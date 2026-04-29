import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { verifyToken } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import Notification from '@/models/Notification';

export async function POST(req, { params }) {
  try {
    const payload = verifyToken(req);
    const { id } = await params;
    await connectDB();

    await Notification.updateOne(
      { _id: id, userId: payload.sub },
      { $set: { read: true, readAt: new Date() } }
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
