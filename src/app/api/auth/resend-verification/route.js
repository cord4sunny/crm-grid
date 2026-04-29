import { NextResponse } from 'next/server';
import { z } from 'zod';
import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import { handleApiError } from '@/lib/errors';
import { sendVerificationEmail } from '@/lib/email';

const resendSchema = z.object({
  email: z.string().email('Invalid email').toLowerCase().trim(),
});

export async function POST(req) {
  try {
    const body = await req.json();
    const data = resendSchema.parse(body);

    await connectDB();

    const user = await User.findOne({ email: data.email });

    // Always return success for security
    if (!user || user.isEmailVerified) {
      return NextResponse.json({ message: 'If your email is registered, a verification link has been sent.' });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.emailVerificationToken = hashedToken;
    user.emailVerificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    await sendVerificationEmail(user.email, rawToken);

    return NextResponse.json({ message: 'If your email is registered, a verification link has been sent.' });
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
