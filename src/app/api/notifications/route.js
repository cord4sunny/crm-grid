import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { verifyToken } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import Notification from '@/models/Notification';

export async function GET(req) {
  try {
    const payload = verifyToken(req);
    await connectDB();

    const url = new URL(req.url);
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '20', 10), 100);
    const unreadOnly = url.searchParams.get('unreadOnly') === 'true';

    const query = { userId: payload.sub };
    if (unreadOnly) query.read = false;

    const [items, unreadCount] = await Promise.all([
      Notification.find(query).sort({ createdAt: -1 }).limit(limit).lean(),
      Notification.countDocuments({ userId: payload.sub, read: false }),
    ]);

    return NextResponse.json({
      notifications: items.map((n) => ({
        id: n._id.toString(),
        type: n.type,
        leadId: n.leadId?.toString() || null,
        leadName: n.leadName || null,
        teamId: n.teamId?.toString() || null,
        message: n.message,
        read: n.read,
        createdAt: n.createdAt,
      })),
      unreadCount,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
