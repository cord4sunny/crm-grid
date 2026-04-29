import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { cacheInvalidate } from '@/lib/cache';
import { handleApiError, throwNotFound } from '@/lib/errors';
import connectDB from '@/lib/db';
import Pipeline from '@/models/Pipeline';
import { z } from 'zod';

const reorderSchema = z.object({
  stageIds: z.array(z.string().min(1)),
});

// PATCH /api/teams/:teamId/pipelines/:pipelineId/stages/reorder — update positions
export async function PATCH(req, { params }) {
  try {
    const { teamId, pipelineId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const body = await req.json();
    const { stageIds } = reorderSchema.parse(body);

    await connectDB();

    const pipeline = await Pipeline.findOne({ _id: pipelineId, teamId });
    if (!pipeline) throwNotFound('Pipeline not found');

    // Reorder stages based on provided order
    const stageMap = new Map();
    for (const stage of pipeline.stages) {
      stageMap.set(stage._id.toString(), stage);
    }

    const reorderedStages = [];
    for (let i = 0; i < stageIds.length; i++) {
      const stage = stageMap.get(stageIds[i]);
      if (!stage) throwNotFound(`Stage ${stageIds[i]} not found`);
      stage.position = i;
      reorderedStages.push(stage);
    }

    pipeline.stages = reorderedStages;
    await pipeline.save();

    await cacheInvalidate(`pipelines:${teamId}*`);

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid reorder data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
