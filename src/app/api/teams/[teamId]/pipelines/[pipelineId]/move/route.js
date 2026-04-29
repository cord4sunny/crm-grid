import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { cacheInvalidate } from '@/lib/cache';
import { handleApiError, throwNotFound } from '@/lib/errors';
import connectDB from '@/lib/db';
import Pipeline from '@/models/Pipeline';
import Activity from '@/models/Activity';
import mongoose from 'mongoose';
import { z } from 'zod';

const moveLeadSchema = z.object({
  leadId: z.string().min(1),
  fromStageId: z.string().nullable().optional(),
  toStageId: z.string().min(1),
  newPosition: z.number().int().min(0),
});

// PATCH /api/teams/:teamId/pipelines/:pipelineId/move — atomic lead move
export async function PATCH(req, { params }) {
  try {
    const { teamId, pipelineId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const body = await req.json();
    const { leadId, fromStageId, toStageId, newPosition } = moveLeadSchema.parse(body);

    await connectDB();

    // Verify pipeline belongs to team
    const pipeline = await Pipeline.findOne({ _id: pipelineId, teamId });
    if (!pipeline) throwNotFound('Pipeline not found');

    const leadObjId = new mongoose.Types.ObjectId(leadId);

    // Find which stage currently has this lead (for activity log)
    let fromStageName = 'none';
    for (const stage of pipeline.stages) {
      if (stage.leads.some(e => e.leadId.toString() === leadId)) {
        fromStageName = stage.name;
        break;
      }
    }

    // Verify destination stage exists
    const destStageCheck = pipeline.stages.id(toStageId);
    if (!destStageCheck) throwNotFound('Destination stage not found');
    const destStageName = destStageCheck.name;

    // Step 1: Remove lead from ALL stages of ALL pipelines on this team
    // (a lead should only ever live in one pipeline, so we strip every other
    // copy before placing — covers re-add from won/lost or another pipeline)
    await Pipeline.updateMany(
      { teamId },
      { $pull: { 'stages.$[].leads': { leadId: leadObjId } } }
    );

    // Step 2: Push lead into destination stage at the correct position
    await Pipeline.updateOne(
      { _id: pipelineId, teamId, 'stages._id': new mongoose.Types.ObjectId(toStageId) },
      { $push: { 'stages.$.leads': { $each: [{ leadId: leadObjId, position: newPosition }], $position: newPosition } } }
    );

    // Log PIPELINE_MOVE activity
    await Activity.create({
      teamId,
      userId: payload.sub,
      leadId,
      type: 'PIPELINE_MOVE',
      description: `Moved lead from "${fromStageName}" to "${destStageName}"`,
      metadata: {
        pipelineId,
        pipelineName: pipeline.name,
        fromStageId: fromStageId || null,
        toStageId,
        fromStageName,
        toStageName: destStageName,
      },
    });

    // Invalidate caches
    await cacheInvalidate(`pipelines:${teamId}*`);
    await cacheInvalidate(`dashboard:${teamId}*`);

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid move data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
