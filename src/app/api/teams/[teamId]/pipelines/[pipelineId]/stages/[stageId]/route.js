import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { cacheInvalidate } from '@/lib/cache';
import { handleApiError, throwNotFound } from '@/lib/errors';
import connectDB from '@/lib/db';
import Pipeline from '@/models/Pipeline';
import { z } from 'zod';

const updateStageSchema = z.object({
  name: z.string().min(1).max(100),
});

// PATCH /api/teams/:teamId/pipelines/:pipelineId/stages/:stageId — rename stage
export async function PATCH(req, { params }) {
  try {
    const { teamId, pipelineId, stageId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const body = await req.json();
    const data = updateStageSchema.parse(body);

    await connectDB();

    const pipeline = await Pipeline.findOne({ _id: pipelineId, teamId });
    if (!pipeline) throwNotFound('Pipeline not found');

    const stage = pipeline.stages.id(stageId);
    if (!stage) throwNotFound('Stage not found');

    stage.name = data.name;
    await pipeline.save();

    await cacheInvalidate(`pipelines:${teamId}*`);

    return NextResponse.json(stage.toObject());
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid stage data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}

// DELETE /api/teams/:teamId/pipelines/:pipelineId/stages/:stageId — reject if has leads
export async function DELETE(req, { params }) {
  try {
    const { teamId, pipelineId, stageId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const pipeline = await Pipeline.findOne({ _id: pipelineId, teamId });
    if (!pipeline) throwNotFound('Pipeline not found');

    const stage = pipeline.stages.id(stageId);
    if (!stage) throwNotFound('Stage not found');

    if (stage.leads && stage.leads.length > 0) {
      return NextResponse.json(
        { error: 'CONFLICT', message: 'Cannot delete a stage that has leads. Move or remove leads first.', details: {} },
        { status: 409 }
      );
    }

    pipeline.stages.pull(stageId);
    await pipeline.save();

    await cacheInvalidate(`pipelines:${teamId}*`);

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
