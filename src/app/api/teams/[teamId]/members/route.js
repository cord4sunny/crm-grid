import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { cacheGet, cacheSet } from '@/lib/cache';
import Team from '@/models/Team';
import User from '@/models/User';

export async function GET(req, { params }) {
  try {
    const payload = verifyToken(req);
    const { teamId } = await params;
    assertTeamAccess(payload, teamId);

    const cacheKey = `team:members:${teamId}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return NextResponse.json({ members: cached });

    await connectDB();
    const team = await Team.findById(teamId).lean();
    if (!team) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Team not found', details: {} },
        { status: 404 }
      );
    }

    const memberUserIds = team.members.map((m) => m.userId);
    const users = await User.find({ _id: { $in: memberUserIds } })
      .select('firstName lastName email avatarUrl')
      .lean();
    const userMap = {};
    users.forEach((u) => {
      userMap[u._id.toString()] = u;
    });

    const members = team.members.map((m) => ({
      userId: m.userId,
      role: m.role,
      joinedAt: m.joinedAt,
      user: userMap[m.userId.toString()] || null,
    }));

    await cacheSet(cacheKey, 300, members);
    return NextResponse.json({ members });
  } catch (err) {
    return handleApiError(err);
  }
}
