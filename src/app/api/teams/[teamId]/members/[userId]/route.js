import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { cacheInvalidate } from '@/lib/cache';
import Team from '@/models/Team';

export async function DELETE(req, { params }) {
  try {
    const payload = verifyToken(req);
    const { teamId, userId } = await params;
    assertTeamAccess(payload, teamId);

    await connectDB();
    const team = await Team.findById(teamId).lean();
    if (!team) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Team not found', details: {} },
        { status: 404 }
      );
    }

    const requester = team.members.find((m) => m.userId.toString() === payload.sub);
    const isRemovingSelf = payload.sub === userId;
    const canRemove =
      isRemovingSelf || (requester && ['ADMIN', 'MANAGER'].includes(requester.role));

    if (!canRemove) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Insufficient permissions to remove member', details: {} },
        { status: 403 }
      );
    }

    await Team.findByIdAndUpdate(teamId, {
      $pull: { members: { userId: new mongoose.Types.ObjectId(userId) } },
    });

    await cacheInvalidate(`team:${teamId}`);
    await cacheInvalidate(`team:members:${teamId}`);
    await cacheInvalidate(`teams:user:${userId}`);

    return NextResponse.json({ success: true, message: 'Member removed' });
  } catch (err) {
    return handleApiError(err);
  }
}
