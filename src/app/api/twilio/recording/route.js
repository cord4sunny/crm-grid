import { NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import CallLog from '@/models/CallLog';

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
    const body = await parseBody(req);

    const recordingSid = body.RecordingSid;
    const recordingUrl = body.RecordingUrl;
    const recordingDuration = parseInt(body.RecordingDuration || '0', 10) || 0;
    const parentCallSid = body.CallSid;

    await connectDB();

    const update = { recordingSid, recordingUrl, recordingDuration };
    if (parentCallSid) update.parentCallSid = parentCallSid;

    if (callLogId) {
      await CallLog.updateOne({ _id: callLogId }, { $set: update });
    } else if (parentCallSid) {
      await CallLog.updateOne(
        { $or: [{ twilioCallSid: parentCallSid }, { parentCallSid }] },
        { $set: update }
      );
    }

    return new NextResponse('<Response/>', { status: 200, headers: { 'Content-Type': 'text/xml' } });
  } catch (err) {
    console.error('[twilio/recording] error', err);
    return new NextResponse('<Response/>', { status: 200, headers: { 'Content-Type': 'text/xml' } });
  }
}
