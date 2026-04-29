import { NextResponse } from 'next/server';
import { z } from 'zod';
import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import Organization from '@/models/Organization';
import { handleApiError } from '@/lib/errors';
import { sendVerificationEmail } from '@/lib/email';

const registerSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  email: z.string().email('Invalid email').toLowerCase().trim(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  orgName: z.string().trim().min(1, 'Organization name is required'),
});

export async function POST(req) {
  try {
    const body = await req.json();
    const data = registerSchema.parse(body);

    await connectDB();

    const existing = await User.findOne({ email: data.email }).lean();
    if (existing) {
      return NextResponse.json(
        { error: 'CONFLICT', message: 'Email already exists', details: {} },
        { status: 409 }
      );
    }

    const org = await Organization.create({ name: data.orgName });

    // Generate email verification token
    const rawVerificationToken = crypto.randomBytes(32).toString('hex');
    const hashedVerificationToken = crypto.createHash('sha256').update(rawVerificationToken).digest('hex');

    const user = await User.create({
      organizationId: org._id,
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      passwordHash: data.password,
      role: 'ADMIN',
      authProvider: 'local',
      isEmailVerified: false,
      emailVerificationToken: hashedVerificationToken,
      emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
    });

    // Send verification email (best-effort, don't fail registration)
    sendVerificationEmail(user.email, rawVerificationToken).catch((err) => {
      console.error('Failed to send verification email:', err.message);
    });

    // Team and project are created during onboarding wizard (setupCompleted = false)
    return NextResponse.json(
      {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        avatarUrl: user.avatarUrl || null,
        role: user.role,
        organizationId: org._id,
        isEmailVerified: false,
        setupCompleted: false,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        {
          error: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: err.errors,
        },
        { status: 400 }
      );
    }
    console.error('[REGISTER ERROR]', err.message, err.stack);
    return handleApiError(err);
  }
}
