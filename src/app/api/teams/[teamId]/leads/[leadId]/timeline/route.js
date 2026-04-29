import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound } from '@/lib/errors';
import { cacheInvalidate } from '@/lib/cache';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import LeadTimeline from '@/models/LeadTimeline';
import Activity from '@/models/Activity';
import '@/models/CallLog';
import { z } from 'zod';

const createEntrySchema = z.object({
  title: z.string().min(1).max(200).trim(),
  description: z.string().max(2000).trim().optional().default(''),
  eventDate: z.string().min(1),
  type: z.enum(['Note', 'Call', 'Meeting', 'Email', 'Task', 'Other']).default('Note'),
});

// GET /api/teams/:teamId/leads/:leadId/timeline
export async function GET(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    const entries = await LeadTimeline.find({ leadId, teamId })
      .sort({ eventDate: -1, createdAt: -1 })
      .populate('createdBy', 'firstName lastName email')
      .populate('callLogId', 'toNumber fromNumber status duration mode recordingSid recordingDuration startedAt endedAt')
      .lean();

    return NextResponse.json({ entries });
  } catch (err) {
    return handleApiError(err);
  }
}

// POST /api/teams/:teamId/leads/:leadId/timeline
export async function POST(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    const body = await req.json();
    const data = createEntrySchema.parse(body);

    const created = await LeadTimeline.create({
      leadId,
      teamId,
      createdBy: payload.sub,
      title: data.title,
      description: data.description || '',
      eventDate: new Date(data.eventDate),
      type: data.type,
    });

    const entry = await LeadTimeline.findById(created._id)
      .populate('createdBy', 'firstName lastName email')
      .lean();

    // Log NOTE_ADDED activity so it appears in the Activities dashboard
    await Activity.create({
      teamId,
      userId: payload.sub,
      leadId,
      type: 'NOTE_ADDED',
      description: `Added "${data.title}" to ${lead.title || 'lead'}`,
      metadata: { timelineEntryId: created._id, entryType: data.type },
    });

    // Invalidate server-side activities cache so it's fresh on next fetch
    await cacheInvalidate(`activities:${teamId}*`).catch(() => {});

    return NextResponse.json({ entry }, { status: 201 });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid timeline entry data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
