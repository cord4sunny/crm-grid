import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyToken } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { handleApiError } from '@/lib/errors';
import User from '@/models/User';

const roleSchema = z.object({
  role: z.string().min(1).max(50),
});

// PATCH /api/org/members/:userId/role — change member role
export async function PATCH(req, { params }) {
  try {
    const payload = verifyToken(req);
    const { userId } = await params;

    if (payload.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only admins can change roles' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { role } = roleSchema.parse(body);

    await connectDB();

    const member = await User.findOne({ _id: userId, organizationId: payload.orgId });
    if (!member) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Member not found in your organization' },
        { status: 404 }
      );
    }

    member.role = role;
    await member.save();

    return NextResponse.json({
      id: member._id,
      role: member.role,
    });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid role', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
