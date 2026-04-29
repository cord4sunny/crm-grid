import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound } from '@/lib/errors';
import connectDB from '@/lib/db';
import CallLog from '@/models/CallLog';
import User from '@/models/User';
import { getTwilioClient, getTwilioConfig } from '@/lib/twilio';

export async function GET(req, { params }) {
  try {
    const { teamId, leadId, callId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const { searchParams } = new URL(req.url);
    const wantRecording = searchParams.get('recording') === '1';

    await connectDB();

    const call = await CallLog.findOne({ _id: callId, teamId, leadId }).lean();
    if (!call) throwNotFound('Call not found');

    if (wantRecording) {
      if (!call.recordingSid) throwNotFound('Recording not available yet');
      const { accountSid, authToken } = getTwilioConfig();
      const client = getTwilioClient();
      const rec = await client.recordings(call.recordingSid).fetch();
      const mediaUrl = `https://api.twilio.com${rec.uri.replace('.json', '.mp3')}`;

      const basic = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
      const twilioRes = await fetch(mediaUrl, { headers: { Authorization: `Basic ${basic}` } });
      if (!twilioRes.ok) {
        throw { status: 502, error: 'TWILIO_ERROR', message: 'Failed to fetch recording' };
      }
      const buf = Buffer.from(await twilioRes.arrayBuffer());
      return new NextResponse(buf, {
        status: 200,
        headers: {
          'Content-Type': 'audio/mpeg',
          'Content-Length': String(buf.length),
          'Cache-Control': 'private, max-age=3600',
        },
      });
    }

    const agent = call.agentId
      ? await User.findById(call.agentId).select('firstName lastName avatarUrl').lean()
      : null;

    return NextResponse.json({ ...call, agent });
  } catch (err) {
    return handleApiError(err);
  }
}
