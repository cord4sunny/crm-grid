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

    const callStatus = body.CallStatus;
    const duration = parseInt(body.CallDuration || '0', 10) || 0;
    const twilioCallSid = body.CallSid;

    await connectDB();

    const update = { status: callStatus };
    if (duration) update.duration = duration;
    if (callStatus === 'in-progress') update.answeredAt = new Date();
    if (['completed', 'failed', 'busy', 'no-answer', 'canceled'].includes(callStatus)) {
      update.endedAt = new Date();
    }
    if (body.ErrorCode) update.errorCode = body.ErrorCode;
    if (body.ErrorMessage) update.errorMessage = body.ErrorMessage;

    if (callLogId) {
      await CallLog.updateOne({ _id: callLogId }, { $set: update });
    } else if (twilioCallSid) {
      await CallLog.updateOne({ twilioCallSid }, { $set: update });
    }

    return new NextResponse('<Response/>', { status: 200, headers: { 'Content-Type': 'text/xml' } });
  } catch (err) {
    console.error('[twilio/status] error', err);
    return new NextResponse('<Response/>', { status: 200, headers: { 'Content-Type': 'text/xml' } });
  }
}
