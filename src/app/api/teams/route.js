import { NextResponse } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/db';
import { verifyToken } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { cacheGet, cacheSet, cacheInvalidate } from '@/lib/cache';
import Team from '@/models/Team';

const createSchema = z.object({
  name: z.string().trim().min(1).max(255),
});

export async function GET(req) {
  try {
    const payload = verifyToken(req);

    const cacheKey = `teams:user:${payload.sub}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return NextResponse.json({ teams: cached });

    await connectDB();
    const teams = await Team.find({ _id: { $in: payload.teamIds } }).lean();

    await cacheSet(cacheKey, 300, teams);
    return NextResponse.json({ teams });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req) {
  try {
    const payload = verifyToken(req);

    if (payload.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only admins can create teams', details: {} },
        { status: 403 }
      );
    }

    const body = await req.json();
    const data = createSchema.parse(body);

    await connectDB();

    const team = await Team.create({
      organizationId: payload.orgId,
      name: data.name,
      members: [{ userId: payload.sub, role: 'ADMIN', joinedAt: new Date() }],
      settings: { autoAddToPipeline: false },
    });

    await cacheInvalidate(`teams:user:${payload.sub}`);

    return NextResponse.json(team.toObject(), { status: 201 });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Validation failed', details: err.errors },
        { status: 400 }
      );
    }
    if (err.code === 11000) {
      return NextResponse.json(
        { error: 'CONFLICT', message: 'Team name already exists in this organization', details: {} },
        { status: 409 }
      );
    }
    return handleApiError(err);
  }
}
