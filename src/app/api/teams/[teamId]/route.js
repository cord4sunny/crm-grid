import { NextResponse } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/db';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { cacheGet, cacheSet, cacheInvalidate } from '@/lib/cache';
import Team from '@/models/Team';
import User from '@/models/User';

const updateSchema = z.object({
  name: z.string().trim().min(1).max(255).optional(),
  settings: z
    .object({
      autoAddToPipeline: z.boolean(),
    })
    .optional(),
});

export async function GET(req, { params }) {
  try {
    const payload = verifyToken(req);
    const { teamId } = await params;
    assertTeamAccess(payload, teamId);

    const cacheKey = `team:${teamId}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return NextResponse.json(cached);

    await connectDB();
    const team = await Team.findById(teamId).lean();
    if (!team) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Team not found', details: {} },
        { status: 404 }
      );
    }

    // Populate member user data
    const memberUserIds = team.members.map((m) => m.userId);
    const users = await User.find({ _id: { $in: memberUserIds } })
      .select('firstName lastName email avatarUrl')
      .lean();
    const userMap = {};
    users.forEach((u) => {
      userMap[u._id.toString()] = u;
    });

    const result = {
      ...team,
      members: team.members.map((m) => ({
        ...m,
        user: userMap[m.userId.toString()] || null,
      })),
    };

    await cacheSet(cacheKey, 300, result);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req, { params }) {
  try {
    const payload = verifyToken(req);
    const { teamId } = await params;
    assertTeamAccess(payload, teamId);

    await connectDB();
    const team = await Team.findById(teamId).lean();
    if (!team) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Team not found', details: {} },
        { status: 404 }
      );
    }

    const member = team.members.find((m) => m.userId.toString() === payload.sub);
    if (!member || !['ADMIN', 'MANAGER'].includes(member.role)) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only ADMIN or MANAGER can update team', details: {} },
        { status: 403 }
      );
    }

    const body = await req.json();
    const data = updateSchema.parse(body);

    const updateFields = {};
    if (data.name) updateFields.name = data.name;
    if (data.settings) updateFields.settings = data.settings;

    const updated = await Team.findByIdAndUpdate(teamId, { $set: updateFields }, { new: true }).lean();

    await cacheInvalidate(`team:${teamId}`);
    await cacheInvalidate(`teams:user:*`);

    return NextResponse.json(updated);
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Validation failed', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}

export async function DELETE(req, { params }) {
  try {
    const payload = verifyToken(req);
    const { teamId } = await params;
    assertTeamAccess(payload, teamId);

    if (payload.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only org admins can delete teams', details: {} },
        { status: 403 }
      );
    }

    await connectDB();
    await Team.findByIdAndDelete(teamId);

    await cacheInvalidate(`team:${teamId}`);
    await cacheInvalidate(`team:members:${teamId}`);
    await cacheInvalidate(`team:settings:${teamId}`);
    await cacheInvalidate(`teams:user:*`);
    await cacheInvalidate(`leads:${teamId}:*`);
    await cacheInvalidate(`pipelines:${teamId}:*`);
    await cacheInvalidate(`dashboard:${teamId}`);

    return NextResponse.json({ success: true, message: 'Team deleted' });
  } catch (err) {
    return handleApiError(err);
  }
}
