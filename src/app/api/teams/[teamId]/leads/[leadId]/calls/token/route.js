import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound, throwForbidden } from '@/lib/errors';
import { getTeamRole, canAccessLead } from '@/lib/rbac';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import Project from '@/models/Project';
import { generateBrowserAccessToken } from '@/lib/twilio';

export async function POST(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const teamRole = await getTeamRole(teamId, payload.sub);
    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    let assignedProjectIds = [];
    if (teamRole === 'SALES_REP') {
      const assigned = await Project.find({ teamId, 'members.userId': payload.sub }).select('_id').lean();
      assignedProjectIds = assigned.map((p) => p._id);
    }
    if (!canAccessLead(lead, payload.sub, teamRole, assignedProjectIds)) {
      throwForbidden('You do not have access to this lead');
    }

    const identity = `agent_${payload.sub}`;
    const token = generateBrowserAccessToken(identity);

    return NextResponse.json({ token, identity });
  } catch (err) {
    return handleApiError(err);
  }
}
