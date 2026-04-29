import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { cacheInvalidate } from '@/lib/cache';
import { handleApiError, throwNotFound } from '@/lib/errors';
import { hasRole } from '@/lib/rbac';
import connectDB from '@/lib/db';
import Pipeline from '@/models/Pipeline';
import { z } from 'zod';

// PATCH /api/teams/:teamId/pipelines/:pipelineId — rename pipeline
const updatePipelineSchema = z.object({
  name: z.string().min(1).max(100),
});

export async function PATCH(req, { params }) {
  try {
    const { teamId, pipelineId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const body = await req.json();
    const data = updatePipelineSchema.parse(body);

    await connectDB();

    const pipeline = await Pipeline.findOneAndUpdate(
      { _id: pipelineId, teamId },
      { $set: { name: data.name } },
      { new: true, lean: true }
    );

    if (!pipeline) throwNotFound('Pipeline not found');

    await cacheInvalidate(`pipelines:${teamId}*`);

    return NextResponse.json(pipeline);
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

// DELETE /api/teams/:teamId/pipelines/:pipelineId — MANAGER+ only
export async function DELETE(req, { params }) {
  try {
    const { teamId, pipelineId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    if (!hasRole(payload, 'MANAGER')) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only Managers and Admins can delete pipelines', details: {} },
        { status: 403 }
      );
    }

    await connectDB();

    const result = await Pipeline.deleteOne({ _id: pipelineId, teamId });
    if (result.deletedCount === 0) throwNotFound('Pipeline not found');

    await cacheInvalidate(`pipelines:${teamId}*`);
    await cacheInvalidate(`dashboard:${teamId}*`);

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
