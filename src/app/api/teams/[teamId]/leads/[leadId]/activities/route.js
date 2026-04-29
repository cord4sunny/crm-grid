import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import connectDB from '@/lib/db';
import Activity from '@/models/Activity';
import User from '@/models/User';

// GET /api/teams/:teamId/leads/:leadId/activities — no cache
export async function GET(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const activities = await Activity.find({ teamId, leadId })
      .sort({ createdAt: -1 })
      .lean();

    // Populate user data
    const userIds = [...new Set(activities.map(a => a.userId?.toString()).filter(Boolean))];
    const users = userIds.length > 0
      ? await User.find({ _id: { $in: userIds } }).select('firstName lastName avatarUrl').lean()
      : [];

    const userMap = Object.fromEntries(users.map(u => [u._id.toString(), u]));

    const populated = activities.map(a => ({
      ...a,
      user: userMap[a.userId?.toString()] || null,
    }));

    return NextResponse.json({ activities: populated });
  } catch (err) {
    return handleApiError(err);
  }
}
