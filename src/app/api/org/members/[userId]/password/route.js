import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyToken } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { handleApiError } from '@/lib/errors';
import User from '@/models/User';

const passwordSchema = z.object({
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

// PATCH /api/org/members/:userId/password — change member password
export async function PATCH(req, { params }) {
  try {
    const payload = verifyToken(req);
    const { userId } = await params;

    if (payload.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only admins can change member passwords' },
        { status: 403 }
      );
    }

    if (payload.sub === userId) {
      return NextResponse.json(
        { error: 'BAD_REQUEST', message: 'Use profile settings to change your own password' },
        { status: 400 }
      );
    }

    const body = await req.json();
    const { password } = passwordSchema.parse(body);

    await connectDB();

    const member = await User.findOne({ _id: userId, organizationId: payload.orgId });
    if (!member) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Member not found in your organization' },
        { status: 404 }
      );
    }

    member.passwordHash = password;
    await member.save();

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid password', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
