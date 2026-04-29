import { NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/db';
import { verifyToken } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import User from '@/models/User';
import RefreshToken from '@/models/RefreshToken';

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

export async function PATCH(req) {
  try {
    const payload = verifyToken(req);
    const body = await req.json();
    const data = passwordSchema.parse(body);

    await connectDB();

    const user = await User.findById(payload.sub).select('+passwordHash');
    if (!user) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'User not found', details: {} },
        { status: 404 }
      );
    }

    const valid = await bcrypt.compare(data.currentPassword, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Current password is incorrect', details: {} },
        { status: 401 }
      );
    }

    if (data.currentPassword === data.newPassword) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'New password must be different from current password', details: {} },
        { status: 400 }
      );
    }

    user.passwordHash = data.newPassword;
    await user.save();

    // Invalidate all refresh tokens
    await RefreshToken.updateMany(
      { userId: payload.sub, revokedAt: null },
      { revokedAt: new Date() }
    );

    return NextResponse.json({ success: true, message: 'Password updated successfully' });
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
