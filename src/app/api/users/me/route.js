import { NextResponse } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/db';
import { verifyToken } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import User from '@/models/User';

const updateSchema = z.object({
  firstName: z.string().trim().min(1).max(100).optional(),
  lastName: z.string().trim().min(1).max(100).optional(),
  avatarUrl: z.string().optional(),
  phoneNumber: z.string().trim().max(30).optional().nullable().or(z.literal('')),
});

export async function GET(req) {
  try {
    const payload = verifyToken(req);
    await connectDB();
    const user = await User.findById(payload.sub).lean();
    if (!user) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'User not found', details: {} },
        { status: 404 }
      );
    }
    return NextResponse.json({
      id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      avatarUrl: user.avatarUrl || null,
      role: user.role,
      emailNotifications: user.emailNotifications,
      dailySummary: user.dailySummary,
      followUpReminderSoundMuted: !!user.followUpReminderSoundMuted,
      phoneNumber: user.phoneNumber || null,
      organizationId: user.organizationId,
      isSuperAdmin: !!user.isSuperAdmin,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req) {
  try {
    const payload = verifyToken(req);
    const body = await req.json();
    const data = updateSchema.parse(body);

    await connectDB();
    const user = await User.findByIdAndUpdate(payload.sub, data, { new: true }).lean();
    if (!user) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'User not found', details: {} },
        { status: 404 }
      );
    }
    return NextResponse.json({
      id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      avatarUrl: user.avatarUrl || null,
      role: user.role,
      emailNotifications: user.emailNotifications,
      dailySummary: user.dailySummary,
      followUpReminderSoundMuted: !!user.followUpReminderSoundMuted,
      phoneNumber: user.phoneNumber || null,
      organizationId: user.organizationId,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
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
