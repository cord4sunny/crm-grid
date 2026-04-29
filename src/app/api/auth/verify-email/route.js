import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import { handleApiError } from '@/lib/errors';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const token = searchParams.get('token');
    const email = searchParams.get('email');

    if (!token || !email) {
      return NextResponse.redirect(`${APP_URL}/auth/verify-email?status=invalid`);
    }

    await connectDB();

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      email: email.toLowerCase(),
      emailVerificationToken: hashedToken,
      emailVerificationExpiresAt: { $gt: new Date() },
    });

    if (!user) {
      return NextResponse.redirect(`${APP_URL}/auth/verify-email?status=expired`);
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = null;
    user.emailVerificationExpiresAt = null;
    await user.save();

    return NextResponse.redirect(`${APP_URL}/auth/verify-email?status=success`);
  } catch (err) {
    console.error('[VERIFY EMAIL ERROR]', err.message, err.stack);
    return NextResponse.redirect(`${APP_URL}/auth/verify-email?status=error`);
  }
}
