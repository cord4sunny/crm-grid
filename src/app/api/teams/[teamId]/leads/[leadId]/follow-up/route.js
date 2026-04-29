import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound, throwForbidden } from '@/lib/errors';
import { getTeamRole, canAccessLead } from '@/lib/rbac';
import { cacheInvalidate } from '@/lib/cache';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import Activity from '@/models/Activity';
import Project from '@/models/Project';

const setFollowUpSchema = z.object({
  scheduledAt: z.string().datetime(),
  scheduledTimezone: z.string().min(1).max(100),
});

export async function POST(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const body = await req.json();
    const data = setFollowUpSchema.parse(body);

    await connectDB();
    const teamRole = await getTeamRole(teamId, payload.sub);

    const lead = await Lead.findOne({ _id: leadId, teamId });
    if (!lead) throwNotFound('Lead not found');

    let assignedProjectIds = [];
    if (teamRole === 'SALES_REP') {
      const assigned = await Project.find({ teamId, 'members.userId': payload.sub }).select('_id').lean();
      assignedProjectIds = assigned.map(p => p._id);
    }
    if (!canAccessLead(lead, payload.sub, teamRole, assignedProjectIds)) {
      throwForbidden('You cannot set a follow-up on this lead');
    }

    const scheduledAt = new Date(data.scheduledAt);
    lead.followUp = {
      scheduledAt,
      scheduledTimezone: data.scheduledTimezone,
      status: 'pending',
      createdBy: payload.sub,
      createdAt: new Date(),
      completedAt: null,
      completedBy: null,
      snoozedUntil: null,
      snoozeCount: 0,
      notifiedAdminAt: null,
    };
    await lead.save();

    await Activity.create({
      teamId,
      userId: payload.sub,
      leadId,
      type: 'LEAD_UPDATED',
      description: `Scheduled follow-up for "${lead.title}"`,
      metadata: { followUpAt: scheduledAt.toISOString() },
    });

    await cacheInvalidate(`lead:${teamId}:${leadId}`);
    await cacheInvalidate(`leads:${teamId}*`);

    return NextResponse.json({ followUp: lead.followUp });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid follow-up data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}

export async function DELETE(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();
    const teamRole = await getTeamRole(teamId, payload.sub);

    const lead = await Lead.findOne({ _id: leadId, teamId });
    if (!lead) throwNotFound('Lead not found');

    let assignedProjectIds = [];
    if (teamRole === 'SALES_REP') {
      const assigned = await Project.find({ teamId, 'members.userId': payload.sub }).select('_id').lean();
      assignedProjectIds = assigned.map(p => p._id);
    }
    if (!canAccessLead(lead, payload.sub, teamRole, assignedProjectIds)) {
      throwForbidden('You cannot clear the follow-up on this lead');
    }

    lead.followUp = null;
    await lead.save();

    await cacheInvalidate(`lead:${teamId}:${leadId}`);
    await cacheInvalidate(`leads:${teamId}*`);

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
