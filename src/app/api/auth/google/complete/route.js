import { NextResponse } from 'next/server';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import Organization from '@/models/Organization';
import RefreshToken from '@/models/RefreshToken';
import { signAccessToken } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';

const JWT_PUBLIC_KEY = (process.env.JWT_PUBLIC_KEY || '').replace(/\\n/g, '\n');
const JWT_REFRESH_TTL = parseInt(process.env.JWT_REFRESH_TTL || '2592000', 10);

export async function POST(req) {
  try {
    const { token, orgName } = await req.json();

    if (!token || !orgName?.trim()) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Token and organization name are required', details: {} },
        { status: 400 }
      );
    }

    // Verify the setup token
    let setupPayload;
    try {
      setupPayload = jwt.verify(token, JWT_PUBLIC_KEY, { algorithms: ['RS256'] });
    } catch {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Invalid or expired setup token. Please try signing in with Google again.', details: {} },
        { status: 401 }
      );
    }

    if (setupPayload.purpose !== 'google_setup') {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Invalid token type', details: {} },
        { status: 401 }
      );
    }

    await connectDB();

    // Check if user was already created (e.g. double submit)
    const existingUser = await User.findOne({ email: setupPayload.email });
    if (existingUser) {
      return NextResponse.json(
        { error: 'CONFLICT', message: 'Account already exists. Please sign in instead.', details: {} },
        { status: 409 }
      );
    }

    // Create org and user (team + project created during onboarding wizard)
    const org = await Organization.create({ name: orgName.trim() });

    const user = await User.create({
      organizationId: org._id,
      firstName: setupPayload.firstName,
      lastName: setupPayload.lastName,
      email: setupPayload.email,
      avatarUrl: setupPayload.avatarUrl || null,
      authProvider: 'google',
      googleId: setupPayload.googleId,
      isEmailVerified: true,
      role: 'ADMIN',
    });

    // Team and project are created during onboarding wizard (setupCompleted = false)

    // Generate tokens (no teamIds yet - will be added after onboarding)
    const tokenPayload = {
      sub: user._id.toString(),
      email: user.email,
      orgId: org._id.toString(),
      teamIds: [],
      role: user.role,
    };

    const accessToken = signAccessToken(tokenPayload);

    const rawRefreshToken = crypto.randomBytes(48).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');

    await RefreshToken.create({
      token: hashedToken,
      userId: user._id,
      expiresAt: new Date(Date.now() + JWT_REFRESH_TTL * 1000),
    });

    const isProduction = process.env.NODE_ENV === 'production';
    const response = NextResponse.json({ accessToken });

    response.cookies.set('crm_refresh', rawRefreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      path: '/',
      maxAge: JWT_REFRESH_TTL,
    });

    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
