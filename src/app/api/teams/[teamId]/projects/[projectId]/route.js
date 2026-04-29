import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { hasRole } from '@/lib/rbac';
import connectDB from '@/lib/db';
import Project from '@/models/Project';
import { z } from 'zod';

// PATCH /api/teams/:teamId/projects/:projectId
const updateProjectSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  status: z.enum(['ACTIVE', 'ON_HOLD', 'COMPLETED', 'ARCHIVED']).optional(),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW']).optional(),
  startDate: z.string().nullable().optional(),
  endDate: z.string().nullable().optional(),
  memberIds: z.array(z.string()).optional(),
});

export async function PATCH(req, { params }) {
  try {
    const { teamId, projectId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    if (!hasRole(payload, 'MANAGER')) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only Managers and Admins can update projects' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const data = updateProjectSchema.parse(body);

    await connectDB();

    const update = {};
    if (data.name !== undefined) update.name = data.name;
    if (data.description !== undefined) update.description = data.description;
    if (data.status !== undefined) update.status = data.status;
    if (data.priority !== undefined) update.priority = data.priority;
    if (data.startDate !== undefined) update.startDate = data.startDate ? new Date(data.startDate) : null;
    if (data.endDate !== undefined) update.endDate = data.endDate ? new Date(data.endDate) : null;
    if (data.memberIds !== undefined) {
      update.members = data.memberIds.map(id => ({ userId: id, assignedAt: new Date() }));
    }

    const project = await Project.findOneAndUpdate(
      { _id: projectId, teamId },
      { $set: update },
      { new: true }
    ).lean();

    if (!project) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Project not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(project);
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

// DELETE /api/teams/:teamId/projects/:projectId
export async function DELETE(req, { params }) {
  try {
    const { teamId, projectId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    if (!hasRole(payload, 'MANAGER')) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only Managers and Admins can delete projects' },
        { status: 403 }
      );
    }

    await connectDB();

    const project = await Project.findOneAndDelete({ _id: projectId, teamId });

    if (!project) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Project not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ message: 'Project deleted' });
  } catch (err) {
    return handleApiError(err);
  }
}
