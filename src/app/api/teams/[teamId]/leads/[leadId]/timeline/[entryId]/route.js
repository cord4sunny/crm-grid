import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound } from '@/lib/errors';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import LeadTimeline from '@/models/LeadTimeline';
import { z } from 'zod';

const updateEntrySchema = z.object({
  title: z.string().min(1).max(200).trim().optional(),
  description: z.string().max(2000).trim().optional(),
  eventDate: z.string().optional().nullable(),
  type: z.enum(['Note', 'Call', 'Meeting', 'Email', 'Task', 'Other']).optional(),
});

// PATCH /api/teams/:teamId/leads/:leadId/timeline/:entryId
export async function PATCH(req, { params }) {
  try {
    const { teamId, leadId, entryId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    const body = await req.json();
    const data = updateEntrySchema.parse(body);

    const updateFields = {};
    if (data.title !== undefined) updateFields.title = data.title;
    if (data.description !== undefined) updateFields.description = data.description;
    if (data.type !== undefined) updateFields.type = data.type;
    if (data.eventDate !== undefined) {
      updateFields.eventDate = data.eventDate ? new Date(data.eventDate) : null;
    }

    const entry = await LeadTimeline.findOneAndUpdate(
      { _id: entryId, leadId, teamId },
      { $set: updateFields },
      { new: true }
    )
      .populate('createdBy', 'firstName lastName email')
      .lean();
    if (!entry) throwNotFound('Timeline entry not found');

    return NextResponse.json({ entry });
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

// DELETE /api/teams/:teamId/leads/:leadId/timeline/:entryId
export async function DELETE(req, { params }) {
  try {
    const { teamId, leadId, entryId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    const entry = await LeadTimeline.findOneAndDelete({
      _id: entryId,
      leadId,
      teamId,
    });
    if (!entry) throwNotFound('Timeline entry not found');

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
