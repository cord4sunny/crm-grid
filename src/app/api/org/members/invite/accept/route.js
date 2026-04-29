import { NextResponse } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/db';
import { handleApiError } from '@/lib/errors';
import Invite from '@/models/Invite';
import User from '@/models/User';
import Organization from '@/models/Organization';
import Team from '@/models/Team';

const acceptSchema = z.object({
  token: z.string().min(1),
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

// GET /api/org/members/invite/accept?token=xxx — validate invite token
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const token = searchParams.get('token');

    if (!token) {
      return NextResponse.json({ error: 'BAD_REQUEST', message: 'Token is required' }, { status: 400 });
    }

    await connectDB();

    const invite = await Invite.findOne({ token, acceptedAt: null, expiresAt: { $gt: new Date() } })
      .populate('organizationId', 'name')
      .lean();

    if (!invite) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Invite is invalid or has expired' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      email: invite.email,
      role: invite.role,
      orgName: invite.organizationId?.name,
      expiresAt: invite.expiresAt,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

// POST /api/org/members/invite/accept — accept invite and create account
export async function POST(req) {
  try {
    const body = await req.json();
    const { token, firstName, lastName, password } = acceptSchema.parse(body);

    await connectDB();

    const invite = await Invite.findOne({ token, acceptedAt: null, expiresAt: { $gt: new Date() } });
    if (!invite) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Invite is invalid or has expired' },
        { status: 404 }
      );
    }

    // Check if email already registered
    const existing = await User.findOne({ email: invite.email }).lean();
    if (existing) {
      // Already registered — just mark invite accepted (user can login normally)
      invite.acceptedAt = new Date();
      await invite.save();
      return NextResponse.json({ message: 'Already registered. Please login.' });
    }

    // Create user in the org
    const user = await User.create({
      organizationId: invite.organizationId,
      firstName,
      lastName,
      email: invite.email,
      passwordHash: password,
      role: invite.role,
    });

    // Add to first team in the org (if any)
    const team = await Team.findOne({ organizationId: invite.organizationId });
    if (team) {
      team.members.push({ userId: user._id, role: invite.role, joinedAt: new Date() });
      await team.save();
    }

    invite.acceptedAt = new Date();
    await invite.save();

    return NextResponse.json({ message: 'Account created successfully. Please login.' }, { status: 201 });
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
