import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound, throwForbidden } from '@/lib/errors';
import { getTeamRole, canAccessLead } from '@/lib/rbac';
import { cacheInvalidate } from '@/lib/cache';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import Team from '@/models/Team';
import Project from '@/models/Project';

export async function POST(req, { params }) {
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
      throwForbidden('You cannot snooze the follow-up on this lead');
    }
    if (!lead.followUp || lead.followUp.status !== 'pending') {
      return NextResponse.json(
        { error: 'INVALID_STATE', message: 'No pending follow-up to snooze', details: {} },
        { status: 400 }
      );
    }

    const team = await Team.findById(teamId).lean();
    const interval = team?.settings?.followUpReminder?.intervalMinutes ?? 15;
    const snoozedUntil = new Date(Date.now() + interval * 60 * 1000);
    lead.followUp.snoozedUntil = snoozedUntil;
    lead.followUp.snoozeCount = (lead.followUp.snoozeCount || 0) + 1;
    await lead.save();

    await cacheInvalidate(`lead:${teamId}:${leadId}`);

    return NextResponse.json({ followUp: lead.followUp });
  } catch (err) {
    return handleApiError(err);
  }
}
