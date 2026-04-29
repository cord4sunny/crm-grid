import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound } from '@/lib/errors';
import { cacheInvalidate } from '@/lib/cache';
import connectDB from '@/lib/db';
import LeadTimeline from '@/models/LeadTimeline';
import Activity from '@/models/Activity';
import Lead from '@/models/Lead';
import { z } from 'zod';

const notesSchema = z.object({
  title: z.string().min(1).max(200).trim().optional(),
  description: z.string().max(2000).trim(),
});

// PATCH /api/teams/:teamId/leads/:leadId/calls/:callId/notes
// Updates the existing call timeline entry with notes/description
export async function PATCH(req, { params }) {
  try {
    const { teamId, leadId, callId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const body = await req.json();
    const data = notesSchema.parse(body);

    // Find the timeline entry linked to this call
    const entry = await LeadTimeline.findOne({ callLogId: callId, leadId, teamId });
    if (!entry) throwNotFound('Call timeline entry not found');

    // Update the entry with the notes
    if (data.title) entry.title = data.title;
    entry.description = data.description;
    await entry.save();

    const populated = await LeadTimeline.findById(entry._id)
      .populate('createdBy', 'firstName lastName email')
      .populate('callLogId', 'toNumber fromNumber status duration mode recordingSid recordingDuration startedAt endedAt')
      .lean();

    // Log activity
    const lead = await Lead.findById(leadId).select('title').lean();
    await Activity.create({
      teamId,
      userId: payload.sub,
      leadId,
      type: 'NOTE_ADDED',
      description: `Added call notes to ${lead?.title || 'lead'}`,
      metadata: { callLogId: callId, timelineEntryId: entry._id },
    });

    await cacheInvalidate(`activities:${teamId}*`).catch(() => {});

    return NextResponse.json({ entry: populated });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid notes data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
