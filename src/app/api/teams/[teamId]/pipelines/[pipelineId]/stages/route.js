import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { cacheInvalidate } from '@/lib/cache';
import { handleApiError, throwNotFound } from '@/lib/errors';
import connectDB from '@/lib/db';
import Pipeline from '@/models/Pipeline';
import { z } from 'zod';

const addStageSchema = z.object({
  name: z.string().min(1).max(100),
});

// POST /api/teams/:teamId/pipelines/:pipelineId/stages — add stage
export async function POST(req, { params }) {
  try {
    const { teamId, pipelineId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const body = await req.json();
    const data = addStageSchema.parse(body);

    await connectDB();

    const pipeline = await Pipeline.findOne({ _id: pipelineId, teamId });
    if (!pipeline) throwNotFound('Pipeline not found');

    const position = pipeline.stages.length;
    pipeline.stages.push({
      name: data.name,
      position,
      leads: [],
    });

    await pipeline.save();

    await cacheInvalidate(`pipelines:${teamId}*`);

    const newStage = pipeline.stages[pipeline.stages.length - 1];
    return NextResponse.json(newStage.toObject(), { status: 201 });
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
