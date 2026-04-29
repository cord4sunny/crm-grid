import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { cacheGet, cacheSet, cacheInvalidate } from '@/lib/cache';
import { handleApiError } from '@/lib/errors';
import { hasRole, getTeamRole, getLeadAccessScope } from '@/lib/rbac';
import connectDB from '@/lib/db';
import Pipeline from '@/models/Pipeline';
import Lead from '@/models/Lead';
import { z } from 'zod';

// GET /api/teams/:teamId/pipelines — all pipelines with stages, leads populated, cached 30s
export async function GET(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get('projectId') || null;

    await connectDB();

    // Determine team-level role and lead access scope (project-based for non-admins)
    const teamRole = await getTeamRole(teamId, payload.sub);
    const access = await getLeadAccessScope(teamId, payload.sub, teamRole);

    const scopeKey = access.allowAll ? 'all' : `u${payload.sub}`;
    const cacheKey = projectId
      ? `pipelines:${teamId}:${projectId}:${scopeKey}`
      : `pipelines:${teamId}:${scopeKey}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return NextResponse.json({ pipelines: cached });

    const pipelineFilter = { teamId };
    if (projectId) {
      // Include both project-specific pipelines AND team-wide pipelines (no projectId)
      const projectObjId = new mongoose.Types.ObjectId(projectId);
      pipelineFilter.$or = [
        { projectId: projectObjId },
        { projectId: { $exists: false } },
        { projectId: null },
      ];
    }
    const pipelines = await Pipeline.find(pipelineFilter).sort({ position: 1 }).lean();

    // Populate lead data in each stage
    const allLeadIds = [];
    for (const pipeline of pipelines) {
      for (const stage of pipeline.stages) {
        for (const entry of stage.leads || []) {
          allLeadIds.push(entry.leadId);
        }
      }
    }

    let leadMap = {};
    if (allLeadIds.length > 0) {
      const leadFilter = { _id: { $in: allLeadIds } };
      // Filter leads by selected project
      if (projectId) {
        leadFilter.projectId = new mongoose.Types.ObjectId(projectId);
      }
      // Non-admin/manager members see their own leads + leads in projects they're assigned to
      if (!access.allowAll) Object.assign(leadFilter, access.scope);
      const leads = await Lead.find(leadFilter).lean();
      leadMap = Object.fromEntries(leads.map(l => [l._id.toString(), l]));
    }

    // Attach lead data to entries — exclude won/lost leads from active pipeline view
    const populated = pipelines.map(p => ({
      ...p,
      stages: p.stages.map(s => ({
        ...s,
        leads: (s.leads || [])
          .map(entry => {
            const lead = leadMap[entry.leadId?.toString()];
            return lead && lead.status === 'open' ? { ...lead, position: entry.position } : null;
          })
          .filter(Boolean),
      })),
    }));

    await cacheSet(cacheKey, 10, populated);
    return NextResponse.json({ pipelines: populated });
  } catch (err) {
    return handleApiError(err);
  }
}

// POST /api/teams/:teamId/pipelines — create pipeline with default stages
const createPipelineSchema = z.object({
  name: z.string().min(1).max(100),
  projectId: z.string().optional(),
  stages: z.array(z.object({
    name: z.string().min(1).max(100),
  })).optional(),
});

export async function POST(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    if (!hasRole(payload, 'MANAGER')) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only Managers and Admins can create pipelines', details: {} },
        { status: 403 }
      );
    }

    const body = await req.json();
    const data = createPipelineSchema.parse(body);

    await connectDB();

    // Get next position
    const lastPipeline = await Pipeline.findOne({ teamId }).sort({ position: -1 }).lean();
    const position = (lastPipeline?.position ?? -1) + 1;

    const defaultStages = data.stages || [
      { name: 'Lead', position: 0, leads: [] },
      { name: 'Contacted', position: 1, leads: [] },
      { name: 'Proposal', position: 2, leads: [] },
      { name: 'Negotiation', position: 3, leads: [] },
      { name: 'Closed', position: 4, leads: [] },
    ];

    const pipeline = await Pipeline.create({
      teamId,
      projectId: data.projectId || undefined,
      name: data.name,
      position,
      stages: defaultStages.map((s, i) => ({
        name: s.name,
        position: s.position ?? i,
        leads: [],
      })),
    });

    await cacheInvalidate(`pipelines:${teamId}*`);

    return NextResponse.json(pipeline.toObject(), { status: 201 });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid pipeline data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
