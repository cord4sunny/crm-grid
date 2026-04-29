import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { cacheGet, cacheSet, cacheInvalidate } from '@/lib/cache';
import { handleApiError } from '@/lib/errors';
import { getTeamRole, getLeadAccessScope } from '@/lib/rbac';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import Activity from '@/models/Activity';
import Pipeline from '@/models/Pipeline';
import Team from '@/models/Team';
import KeyContact from '@/models/KeyContact';
import { z } from 'zod';

// GET /api/teams/:teamId/leads — supports both cursor and page-based pagination, Redis cached 30s
export async function GET(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const { searchParams } = new URL(req.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '20', 10), 100);
    const page = parseInt(searchParams.get('page') || '1', 10);
    const cursor = searchParams.get('cursor') || null;
    const source = searchParams.get('source') || null;
    const owner = searchParams.get('owner') || null;
    const label = searchParams.get('label') || null;
    const status = searchParams.get('status') || null;
    const projectId = searchParams.get('projectId') || null;
    const dateFrom = searchParams.get('dateFrom') || null;
    const dateTo = searchParams.get('dateTo') || null;
    const usePaged = searchParams.get('paged') === '1';

    // Check team-level role (not org-level) to determine lead visibility
    await connectDB();
    const teamRole = await getTeamRole(teamId, payload.sub);
    const isManagerOrAbove = teamRole === 'ADMIN' || teamRole === 'MANAGER';
    const access = await getLeadAccessScope(teamId, payload.sub, teamRole);

    // Admins/managers may optionally narrow by owner; non-admins ignore the owner param
    const ownerFilter = isManagerOrAbove ? (owner || null) : null;

    // Cache key must vary per-user because non-admins see a different result set
    const cacheScope = access.allowAll ? 'all' : `u${payload.sub}`;
    const filterKey = [cacheScope, source, ownerFilter, label, status, projectId, dateFrom, dateTo, usePaged ? `p${page}` : cursor, limit].join(':');
    const cacheKey = `leads:${teamId}:${filterKey}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return NextResponse.json(cached);

    const filter = { teamId };
    if (!access.allowAll) Object.assign(filter, access.scope);
    if (ownerFilter) filter.ownerId = ownerFilter;
    if (source) filter.source = source;
    if (label) filter.labels = label;
    if (status) filter.status = status;
    if (projectId) filter.projectId = projectId;
    if (dateFrom || dateTo) {
      filter.createdAt = {};
      if (dateFrom) filter.createdAt.$gte = new Date(dateFrom);
      if (dateTo) filter.createdAt.$lte = new Date(dateTo);
    }

    if (usePaged) {
      // Page-based pagination: return total count + current page
      const skip = (page - 1) * limit;
      const [leads, total] = await Promise.all([
        Lead.find(filter).sort({ _id: -1 }).skip(skip).limit(limit).lean(),
        Lead.countDocuments(filter),
      ]);
      const result = { leads, total, page, limit, totalPages: Math.ceil(total / limit) };
      await cacheSet(cacheKey, 30, result);
      return NextResponse.json(result);
    }

    // Cursor-based pagination (used by infinite scroll / pipeline)
    if (cursor) filter._id = { $lt: cursor };
    const leads = await Lead.find(filter)
      .sort({ _id: -1 })
      .limit(limit + 1)
      .lean();

    const hasMore = leads.length > limit;
    if (hasMore) leads.pop();
    const nextCursor = hasMore && leads.length > 0 ? leads[leads.length - 1]._id : null;

    const result = { leads, nextCursor, hasMore };
    await cacheSet(cacheKey, 30, result);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}

// POST /api/teams/:teamId/leads — create lead
const createLeadSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  email: z.string().email('Valid email is required').max(320),
  phone: z.string().max(50).optional().or(z.literal('')),
  website: z.string().max(500).optional().or(z.literal('')),
  value: z.number().min(0).optional(),
  source: z.string().max(100).optional(),
  sourceChannel: z.string().max(100).optional().or(z.literal('')),
  nextActivity: z.string().max(500).optional().or(z.literal('')),
  expectedCloseDate: z.string().optional().or(z.literal('')),
  labels: z.array(z.string().max(50)).max(20).optional(),
  ownerId: z.string().optional(),
  projectId: z.string().optional(),
  comments: z.string().max(5000).optional().or(z.literal('')),
});

export async function POST(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const body = await req.json();
    const data = createLeadSchema.parse(body);

    await connectDB();

    const normalizedEmail = data.email.toLowerCase().trim();
    const existing = await Lead.findOne({ email: normalizedEmail }).select('_id').lean();
    if (existing) {
      return NextResponse.json(
        { error: 'DUPLICATE_EMAIL', message: 'A lead with this email already exists' },
        { status: 409 }
      );
    }

    const lead = await Lead.create({
      teamId,
      projectId: data.projectId || undefined,
      ownerId: data.ownerId || payload.sub,
      createdBy: payload.sub,
      title: data.title,
      email: normalizedEmail,
      phone: data.phone || undefined,
      website: data.website || undefined,
      value: data.value,
      source: data.source || 'Manually created',
      sourceChannel: data.sourceChannel || undefined,
      nextActivity: data.nextActivity || undefined,
      comments: data.comments || undefined,
      expectedCloseDate: data.expectedCloseDate ? new Date(data.expectedCloseDate) : undefined,
      labels: data.labels || [],
    });

    // Seed key contact from lead email
    await KeyContact.create({
      leadId: lead._id,
      teamId,
      name: '',
      email: data.email.toLowerCase().trim(),
      phone: data.phone || '',
    });

    // Log LEAD_CREATED activity
    await Activity.create({
      teamId,
      userId: payload.sub,
      leadId: lead._id,
      type: 'LEAD_CREATED',
      description: `Created lead "${lead.title}"`,
      metadata: { leadTitle: lead.title },
    });

    // Auto-add to pipeline if team setting is enabled (read from DB, not client)
    const team = await Team.findById(teamId).select('settings').lean();
    if (team?.settings?.autoAddToPipeline) {
      // Use defaultPipelineId if set, otherwise fallback to first pipeline
      let pipeline = null;
      if (team.settings.defaultPipelineId) {
        pipeline = await Pipeline.findOne({ _id: team.settings.defaultPipelineId, teamId }).lean();
      }
      if (!pipeline) {
        pipeline = await Pipeline.findOne({ teamId }).sort({ position: 1 }).lean();
      }

      if (pipeline && pipeline.stages.length > 0) {
        const firstStage = pipeline.stages[0];
        const maxPos = firstStage.leads?.length || 0;
        await Pipeline.updateOne(
          { _id: pipeline._id, 'stages._id': firstStage._id },
          { $push: { 'stages.$.leads': { leadId: lead._id, position: maxPos } } }
        );

        // Log PIPELINE_MOVE activity
        await Activity.create({
          teamId,
          userId: payload.sub,
          leadId: lead._id,
          type: 'PIPELINE_MOVE',
          description: `Auto-added "${lead.title}" to pipeline "${pipeline.name}" → ${firstStage.name}`,
          metadata: {
            pipelineId: pipeline._id,
            pipelineName: pipeline.name,
            toStageId: firstStage._id,
            toStageName: firstStage.name,
          },
        });

        await cacheInvalidate(`pipelines:${teamId}*`);
      }
    }

    // Invalidate leads cache
    await cacheInvalidate(`leads:${teamId}*`);
    await cacheInvalidate(`dashboard:${teamId}*`);

    return NextResponse.json(lead.toObject(), { status: 201 });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid lead data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
