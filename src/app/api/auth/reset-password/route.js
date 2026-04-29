import { NextResponse } from 'next/server';
import { z } from 'zod';
import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import RefreshToken from '@/models/RefreshToken';
import { handleApiError } from '@/lib/errors';

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export async function POST(req) {
  try {
    const body = await req.json();
    const data = resetPasswordSchema.parse(body);

    const hashedToken = crypto.createHash('sha256').update(data.token).digest('hex');

    await connectDB();

    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpiresAt: { $gt: new Date() },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Invalid or expired reset token', details: {} },
        { status: 401 }
      );
    }

    user.passwordHash = data.password;
    user.passwordResetToken = null;
    user.passwordResetExpiresAt = null;
    await user.save();

    // Invalidate all refresh tokens for this user
    await RefreshToken.deleteMany({ userId: user._id });

    return NextResponse.json({ message: 'Password reset successfully' });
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
