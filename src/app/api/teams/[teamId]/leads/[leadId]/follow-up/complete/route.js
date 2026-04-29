import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound, throwForbidden } from '@/lib/errors';
import { getTeamRole, canAccessLead } from '@/lib/rbac';
import { cacheInvalidate } from '@/lib/cache';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import Activity from '@/models/Activity';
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
      throwForbidden('You cannot complete the follow-up on this lead');
    }
    if (!lead.followUp || lead.followUp.status !== 'pending') {
      return NextResponse.json(
        { error: 'INVALID_STATE', message: 'No pending follow-up to complete', details: {} },
        { status: 400 }
      );
    }

    lead.followUp.status = 'completed';
    lead.followUp.completedAt = new Date();
    lead.followUp.completedBy = payload.sub;
    await lead.save();

    await Activity.create({
      teamId,
      userId: payload.sub,
      leadId,
      type: 'LEAD_UPDATED',
      description: `Completed follow-up for "${lead.title}"`,
      metadata: { followUpCompletedAt: lead.followUp.completedAt.toISOString() },
    });

    await cacheInvalidate(`lead:${teamId}:${leadId}`);
    await cacheInvalidate(`leads:${teamId}*`);

    return NextResponse.json({ followUp: lead.followUp });
  } catch (err) {
    return handleApiError(err);
  }
}
