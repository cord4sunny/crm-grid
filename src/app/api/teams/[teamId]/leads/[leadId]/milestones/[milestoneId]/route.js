import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound } from '@/lib/errors';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import LeadMilestone from '@/models/LeadMilestone';
import { z } from 'zod';

const updateMilestoneSchema = z.object({
  title: z.string().min(1).max(200).trim().optional(),
  dueDate: z.string().optional().nullable(),
  status: z.enum(['Pending', 'In Progress', 'Completed']).optional(),
});

// PATCH /api/teams/:teamId/leads/:leadId/milestones/:milestoneId
export async function PATCH(req, { params }) {
  try {
    const { teamId, leadId, milestoneId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    const body = await req.json();
    const data = updateMilestoneSchema.parse(body);

    const updateFields = {};
    if (data.title !== undefined) updateFields.title = data.title;
    if (data.status !== undefined) updateFields.status = data.status;
    if (data.dueDate !== undefined) {
      updateFields.dueDate = data.dueDate ? new Date(data.dueDate) : null;
    }

    const milestone = await LeadMilestone.findOneAndUpdate(
      { _id: milestoneId, leadId, teamId },
      { $set: updateFields },
      { new: true, lean: true }
    );
    if (!milestone) throwNotFound('Milestone not found');

    return NextResponse.json({ milestone });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid milestone data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}

// DELETE /api/teams/:teamId/leads/:leadId/milestones/:milestoneId
export async function DELETE(req, { params }) {
  try {
    const { teamId, leadId, milestoneId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    const milestone = await LeadMilestone.findOneAndDelete({
      _id: milestoneId,
      leadId,
      teamId,
    });
    if (!milestone) throwNotFound('Milestone not found');

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
