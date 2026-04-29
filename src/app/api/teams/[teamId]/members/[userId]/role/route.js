import { NextResponse } from 'next/server';
import { z } from 'zod';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { cacheInvalidate } from '@/lib/cache';
import Team from '@/models/Team';

const roleSchema = z.object({
  role: z.enum(['ADMIN', 'MANAGER', 'SALES_REP']),
});

export async function PATCH(req, { params }) {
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
    if (!requester || !['ADMIN', 'MANAGER'].includes(requester.role)) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only ADMIN or MANAGER can update roles', details: {} },
        { status: 403 }
      );
    }

    const body = await req.json();
    const data = roleSchema.parse(body);

    await Team.findByIdAndUpdate(
      teamId,
      { $set: { 'members.$[elem].role': data.role } },
      { arrayFilters: [{ 'elem.userId': new mongoose.Types.ObjectId(userId) }] }
    );

    await cacheInvalidate(`team:${teamId}`);
    await cacheInvalidate(`team:members:${teamId}`);

    return NextResponse.json({
      userId,
      role: data.role,
      updatedAt: new Date().toISOString(),
    });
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
