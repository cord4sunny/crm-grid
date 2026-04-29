import { NextResponse } from 'next/server';
import { z } from 'zod';
import crypto from 'crypto';
import { verifyToken } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { handleApiError } from '@/lib/errors';
import Invite from '@/models/Invite';
import User from '@/models/User';

const inviteSchema = z.object({
  email: z.string().email('Invalid email').toLowerCase().trim(),
  role: z.string().min(1).max(50).default('SALES_REP'),
});

// POST /api/org/members/invite — create invite link
export async function POST(req) {
  try {
    const payload = verifyToken(req);

    if (payload.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only admins can invite members' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const data = inviteSchema.parse(body);

    await connectDB();

    // Check if already a member
    const existing = await User.findOne({ email: data.email, organizationId: payload.orgId }).lean();
    if (existing) {
      return NextResponse.json(
        { error: 'CONFLICT', message: 'This email is already a member of your organization' },
        { status: 409 }
      );
    }

    // Invalidate any previous pending invites for same email+org
    await Invite.deleteMany({ email: data.email, organizationId: payload.orgId, acceptedAt: null });

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000); // 72 hours

    const invite = await Invite.create({
      organizationId: payload.orgId,
      email: data.email,
      role: data.role,
      token,
      invitedBy: payload.sub,
      expiresAt,
    });

    const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/invite?token=${token}`;

    return NextResponse.json({
      id: invite._id,
      email: invite.email,
      role: invite.role,
      inviteUrl,
      expiresAt: invite.expiresAt,
    }, { status: 201 });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}

// GET /api/org/members/invite — list pending invites
export async function GET(req) {
  try {
    const payload = verifyToken(req);

    if (payload.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only admins can view invites' },
        { status: 403 }
      );
    }

    await connectDB();

    const invites = await Invite.find({
      organizationId: payload.orgId,
      acceptedAt: null,
      expiresAt: { $gt: new Date() },
    }).lean();

    return NextResponse.json(
      invites.map((i) => ({
        id: i._id,
        email: i.email,
        role: i.role,
        expiresAt: i.expiresAt,
        createdAt: i.createdAt,
      }))
    );
  } catch (err) {
    return handleApiError(err);
  }
}
