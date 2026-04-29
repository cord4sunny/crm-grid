import { NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import CallLog from '@/models/CallLog';
import LeadTimeline from '@/models/LeadTimeline';
import Lead from '@/models/Lead';
import {
  buildOutboundTwiml,
  buildConnectAgentTwiml,
  getWebhookUrl,
  getTwilioConfig,
} from '@/lib/twilio';
import { normalizeE164, isValidE164 } from '@/lib/phone';

export const dynamic = 'force-dynamic';

async function parseBody(req) {
  const text = await req.text();
  const params = new URLSearchParams(text);
  return Object.fromEntries(params.entries());
}

export async function POST(req) {
  try {
    const { searchParams } = new URL(req.url);
    const callLogId = searchParams.get('callLogId');
    const agentPhoneParam = searchParams.get('agentPhone');
    const toParam = searchParams.get('to');

    const body = await parseBody(req);
    const twilioCallSid = body.CallSid;

    await connectDB();

    if (agentPhoneParam) {
      if (callLogId) {
        await CallLog.updateOne(
          { _id: callLogId },
          { $set: { twilioCallSid, status: 'ringing', startedAt: new Date() } }
        );
      }
      const twiml = buildConnectAgentTwiml({
        agentPhone: agentPhoneParam,
        recordingStatusCallbackUrl: getWebhookUrl(`/api/twilio/recording?callLogId=${callLogId || ''}`),
      });
      return new NextResponse(twiml, { status: 200, headers: { 'Content-Type': 'text/xml' } });
    }

    const browserCallLogId = callLogId || body.callLogId;
    const browserTo = toParam || body.To || body.to;
    const twilioPhone = getTwilioConfig().phoneNumber;
    const fromRaw = body.From;
    const from = (fromRaw && fromRaw.startsWith('+')) ? fromRaw : twilioPhone;

    const normalizedTo = normalizeE164(browserTo, 'IN');
    if (!normalizedTo || !isValidE164(normalizedTo)) {
      const twiml = '<?xml version="1.0" encoding="UTF-8"?><Response><Say>Invalid destination number.</Say></Response>';
      return new NextResponse(twiml, { status: 200, headers: { 'Content-Type': 'text/xml' } });
    }

    if (browserCallLogId) {
      await CallLog.updateOne(
        { _id: browserCallLogId },
        {
          $set: {
            twilioCallSid,
            toNumber: normalizedTo,
            fromNumber: from,
            status: 'ringing',
            startedAt: new Date(),
          },
        }
      );

      const call = await CallLog.findById(browserCallLogId).lean();
      if (call) {
        const lead = await Lead.findById(call.leadId).select('title').lean();
        await LeadTimeline.create({
          leadId: call.leadId,
          teamId: call.teamId,
          createdBy: call.agentId,
          title: `Browser call to ${lead?.title || 'lead'}`,
          description: `Call to ${normalizedTo}`,
          eventDate: new Date(),
          type: 'Call',
          callLogId: browserCallLogId,
        });
      }
    }

    const twiml = buildOutboundTwiml({
      to: normalizedTo,
      from,
      recordingStatusCallbackUrl: getWebhookUrl(`/api/twilio/recording?callLogId=${browserCallLogId || ''}`),
      statusCallbackUrl: getWebhookUrl(`/api/twilio/status?callLogId=${browserCallLogId || ''}`),
    });

    return new NextResponse(twiml, { status: 200, headers: { 'Content-Type': 'text/xml' } });
  } catch (err) {
    console.error('[twilio/voice] error', err);
    const twiml = '<?xml version="1.0" encoding="UTF-8"?><Response><Say>An error occurred connecting your call.</Say></Response>';
    return new NextResponse(twiml, { status: 200, headers: { 'Content-Type': 'text/xml' } });
  }
}
