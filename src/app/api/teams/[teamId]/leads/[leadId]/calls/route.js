import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound, throwForbidden, throwValidation } from '@/lib/errors';
import { getTeamRole, canAccessLead } from '@/lib/rbac';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import Project from '@/models/Project';
import CallLog from '@/models/CallLog';
import User from '@/models/User';
import LeadTimeline from '@/models/LeadTimeline';
import { getTwilioClient, getTwilioConfig, getWebhookUrl } from '@/lib/twilio';
import { normalizeE164, isValidE164 } from '@/lib/phone';

async function assertLeadAccess(teamId, leadId, payload) {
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
  return { lead, teamRole };
}

export async function GET(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();
    await assertLeadAccess(teamId, leadId, payload);

    const calls = await CallLog.find({ teamId, leadId })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    const agentIds = [...new Set(calls.map((c) => c.agentId?.toString()).filter(Boolean))];
    const agents = agentIds.length
      ? await User.find({ _id: { $in: agentIds } }).select('firstName lastName avatarUrl').lean()
      : [];
    const agentMap = Object.fromEntries(agents.map((a) => [a._id.toString(), a]));

    const populated = calls.map((c) => ({
      ...c,
      agent: agentMap[c.agentId?.toString()] || null,
    }));

    return NextResponse.json({ calls: populated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const body = await req.json();
    const { to, mode, defaultCountry = 'IN' } = body || {};

    if (!to) throwValidation('Destination phone number is required');
    if (!['browser', 'phone'].includes(mode)) throwValidation('mode must be "browser" or "phone"');

    const normalizedTo = normalizeE164(to, defaultCountry);
    if (!normalizedTo || !isValidE164(normalizedTo)) {
      throwValidation('Invalid destination phone number');
    }

    await connectDB();
    const { lead } = await assertLeadAccess(teamId, leadId, payload);

    const config = getTwilioConfig();
    if (!config.accountSid || !config.authToken || !config.phoneNumber) {
      throw { status: 500, error: 'TWILIO_NOT_CONFIGURED', message: 'Twilio is not configured' };
    }

    const callLog = await CallLog.create({
      teamId,
      leadId,
      agentId: payload.sub,
      fromNumber: config.phoneNumber,
      toNumber: normalizedTo,
      direction: 'outbound',
      mode,
      status: 'initiated',
    });

    if (mode === 'browser') {
      return NextResponse.json({
        callLogId: callLog._id.toString(),
        to: normalizedTo,
        from: config.phoneNumber,
      });
    }

    const agent = await User.findById(payload.sub).select('phoneNumber firstName').lean();
    const agentPhone = normalizeE164(agent?.phoneNumber, defaultCountry);
    if (!agentPhone || !isValidE164(agentPhone)) {
      await CallLog.deleteOne({ _id: callLog._id });
      throwValidation('Your phone number is not set. Update it in your profile.');
    }

    const client = getTwilioClient();
    const twimlUrl = getWebhookUrl(`/api/twilio/voice?callLogId=${callLog._id}&agentPhone=${encodeURIComponent(agentPhone)}`);
    const statusUrl = getWebhookUrl(`/api/twilio/status?callLogId=${callLog._id}`);

    const call = await client.calls.create({
      to: normalizedTo,
      from: config.phoneNumber,
      url: twimlUrl,
      method: 'POST',
      statusCallback: statusUrl,
      statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed'],
      statusCallbackMethod: 'POST',
      record: true,
      recordingStatusCallback: getWebhookUrl(`/api/twilio/recording?callLogId=${callLog._id}`),
      recordingStatusCallbackEvent: ['completed'],
    });

    await CallLog.updateOne(
      { _id: callLog._id },
      { $set: { twilioCallSid: call.sid, startedAt: new Date(), status: 'queued' } }
    );

    await LeadTimeline.create({
      leadId,
      teamId,
      createdBy: payload.sub,
      title: `Call initiated to ${lead.title}`,
      description: `Phone call to ${normalizedTo}`,
      eventDate: new Date(),
      type: 'Call',
      callLogId: callLog._id,
    });

    return NextResponse.json({
      callLogId: callLog._id.toString(),
      twilioCallSid: call.sid,
      status: call.status,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
