import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { hasRole } from '@/lib/rbac';
import connectDB from '@/lib/db';
import Project from '@/models/Project';
import Pipeline from '@/models/Pipeline';
import User from '@/models/User';
import { cacheInvalidate } from '@/lib/cache';
import { z } from 'zod';

// GET /api/teams/:teamId/projects
export async function GET(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '10', 10)));
    const skip = (page - 1) * limit;

    const query = { teamId };
    const [projects, total] = await Promise.all([
      Project.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Project.countDocuments(query),
    ]);

    // Populate member details
    const allUserIds = [];
    for (const project of projects) {
      for (const member of project.members || []) {
        allUserIds.push(member.userId);
      }
    }

    let userMap = {};
    if (allUserIds.length > 0) {
      const users = await User.find({ _id: { $in: allUserIds } })
        .select('firstName lastName email')
        .lean();
      userMap = Object.fromEntries(users.map(u => [u._id.toString(), u]));
    }

    const populated = projects.map(p => ({
      ...p,
      id: p._id.toString(),
      members: (p.members || []).map(m => ({
        ...m,
        userId: m.userId.toString(),
        ...(userMap[m.userId.toString()] || {}),
      })),
    }));

    return NextResponse.json({ projects: populated, total, page, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    return handleApiError(err);
  }
}

// POST /api/teams/:teamId/projects
const createProjectSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional().default(''),
  status: z.enum(['ACTIVE', 'ON_HOLD', 'COMPLETED', 'ARCHIVED']).optional().default('ACTIVE'),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW']).optional().default('MEDIUM'),
  startDate: z.string().nullable().optional(),
  endDate: z.string().nullable().optional(),
  memberIds: z.array(z.string()).optional().default([]),
});

export async function POST(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    if (!hasRole(payload, 'MANAGER')) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only Managers and Admins can create projects' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const data = createProjectSchema.parse(body);

    await connectDB();

    const project = await Project.create({
      teamId,
      name: data.name,
      description: data.description,
      status: data.status,
      priority: data.priority,
      startDate: data.startDate ? new Date(data.startDate) : null,
      endDate: data.endDate ? new Date(data.endDate) : null,
      members: data.memberIds.map(id => ({ userId: id })),
    });

    // Auto-create default pipeline for the new project
    const lastPipeline = await Pipeline.findOne({ teamId }).sort({ position: -1 }).lean();
    const position = (lastPipeline?.position ?? -1) + 1;
    await Pipeline.create({
      teamId,
      projectId: project._id,
      name: 'Pipeline',
      position,
      stages: [
        { name: 'Lead', position: 0, leads: [] },
        { name: 'Contacted', position: 1, leads: [] },
        { name: 'Proposal', position: 2, leads: [] },
        { name: 'Negotiation', position: 3, leads: [] },
        { name: 'Closed', position: 4, leads: [] },
      ],
    });

    await cacheInvalidate(`pipelines:${teamId}*`);

    return NextResponse.json(project.toObject(), { status: 201 });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid project data', details: err.errors },
        { status: 400 }
      );
    }
    if (err.code === 11000) {
      return NextResponse.json(
        { error: 'CONFLICT', message: 'A project with this name already exists in this team' },
        { status: 409 }
      );
    }
    return handleApiError(err);
  }
}
