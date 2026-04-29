import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound } from '@/lib/errors';
import { cacheInvalidate } from '@/lib/cache';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import Pipeline from '@/models/Pipeline';
import Activity from '@/models/Activity';
import { z } from 'zod';

const statusSchema = z.object({
  status: z.enum(['open', 'won', 'lost']),
  lostReason: z.string().max(500).optional(),
});

// PATCH /api/teams/:teamId/leads/:leadId/status — mark lead as won or lost
export async function PATCH(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const body = await req.json();
    const data = statusSchema.parse(body);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId });
    if (!lead) throwNotFound('Lead not found');

    // Find which pipeline and stage this lead is currently in (before removing)
    const pipelineWithLead = await Pipeline.findOne(
      { teamId, 'stages.leads.leadId': leadId },
    ).lean();

    let closedFromStageName = null;
    if (pipelineWithLead) {
      const stage = pipelineWithLead.stages.find(s =>
        s.leads?.some(l => l.leadId?.toString() === leadId)
      );
      closedFromStageName = stage?.name || null;
    }

    // Update lead status
    const updateFields = { status: data.status };

    if (data.status === 'open') {
      updateFields.wonAt = null;
      updateFields.lostAt = null;
      updateFields.lostReason = null;
      updateFields.closedFromPipelineId = null;
      updateFields.closedFromPipelineName = null;
      updateFields.closedFromStageName = null;
    } else {
      updateFields.closedFromPipelineId = pipelineWithLead?._id || null;
      updateFields.closedFromPipelineName = pipelineWithLead?.name || null;
      updateFields.closedFromStageName = closedFromStageName;
      if (data.status === 'won') {
        updateFields.wonAt = new Date();
        updateFields.lostAt = null;
        updateFields.lostReason = null;
      } else {
        updateFields.lostAt = new Date();
        updateFields.wonAt = null;
        updateFields.lostReason = data.lostReason || null;
      }
    }

    const updated = await Lead.findOneAndUpdate(
      { _id: leadId, teamId },
      { $set: updateFields },
      { new: true, lean: true }
    );

    // Remove lead from all pipeline stages when closing (won/lost leaves pipeline).
    // Reopening doesn't pull — the caller will move it into a stage afterward.
    if (data.status !== 'open') {
      await Pipeline.updateMany(
        { teamId },
        { $pull: { 'stages.$[].leads': { leadId } } }
      );
    }

    // Log activity
    const activityType = data.status === 'won'
      ? 'LEAD_WON'
      : data.status === 'lost'
        ? 'LEAD_LOST'
        : 'LEAD_REOPENED';
    const description = data.status === 'won'
      ? `Marked "${lead.title}" as Won`
      : data.status === 'lost'
        ? `Marked "${lead.title}" as Lost${data.lostReason ? ` — ${data.lostReason}` : ''}`
        : `Reopened "${lead.title}"`;

    try {
      await Activity.create({
        teamId,
        userId: payload.sub,
        leadId,
        type: activityType,
        description,
        metadata: {
          leadTitle: lead.title,
          value: lead.value,
          ...(pipelineWithLead && { pipelineId: pipelineWithLead._id, pipelineName: pipelineWithLead.name, stageName: closedFromStageName }),
          ...(data.lostReason && { lostReason: data.lostReason }),
        },
      });
    } catch (logErr) {
      console.error('Failed to log status activity', logErr);
    }

    // Invalidate caches
    await cacheInvalidate(`lead:${teamId}:${leadId}`);
    await cacheInvalidate(`leads:${teamId}*`);
    await cacheInvalidate(`pipelines:${teamId}*`);
    await cacheInvalidate(`dashboard:${teamId}*`);

    return NextResponse.json(updated);
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid status data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
