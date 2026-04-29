import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { verifyToken } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import Notification from '@/models/Notification';

export async function POST(req) {
  try {
    const payload = verifyToken(req);
    await connectDB();

    const result = await Notification.updateMany(
      { userId: payload.sub, read: false },
      { $set: { read: true, readAt: new Date() } }
    );

    return NextResponse.json({ ok: true, updated: result.modifiedCount });
  } catch (err) {
    return handleApiError(err);
  }
}
