import { NextResponse } from 'next/server';
import { z } from 'zod';
import crypto from 'crypto';
import { nanoid } from 'nanoid';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import { handleApiError } from '@/lib/errors';
import { sendPasswordResetEmail } from '@/lib/email';

const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email').toLowerCase().trim(),
});

export async function POST(req) {
  try {
    const body = await req.json();
    const data = forgotPasswordSchema.parse(body);

    await connectDB();

    const user = await User.findOne({ email: data.email });

    // Always return success (security: don't reveal if email exists)
    if (!user) {
      return NextResponse.json({ message: 'Password reset email sent' });
    }

    // Google-only users don't have a password to reset
    if (user.authProvider === 'google' && !user.passwordHash) {
      return NextResponse.json({ message: 'Password reset email sent' });
    }

    const resetToken = nanoid(32);
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    user.passwordResetToken = hashedToken;
    user.passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save();

    // Send branded reset email (best-effort, don't fail if email service is down)
    await sendPasswordResetEmail(user.email, resetToken);

    return NextResponse.json({ message: 'Password reset email sent' });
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
