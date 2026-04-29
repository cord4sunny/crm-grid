import { NextResponse } from 'next/server';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import Team from '@/models/Team';
import RefreshToken from '@/models/RefreshToken';
import { signAccessToken } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import crypto from 'crypto';

const JWT_REFRESH_TTL = parseInt(process.env.JWT_REFRESH_TTL || '2592000', 10);

const loginSchema = z.object({
  email: z.string().email('Invalid email').toLowerCase().trim(),
  password: z.string().min(1, 'Password is required'),
});

export async function POST(req) {
  try {
    const body = await req.json();
    const data = loginSchema.parse(body);

    await connectDB();

    const user = await User.findOne({ email: data.email }).select('+passwordHash');
    if (!user) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Invalid credentials', details: {} },
        { status: 401 }
      );
    }

    // Google-only users can't login with password
    if (user.authProvider === 'google' && !user.passwordHash) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'This account uses Google Sign-In. Please use the "Continue with Google" button.', details: {} },
        { status: 401 }
      );
    }

    const valid = await bcrypt.compare(data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Invalid credentials', details: {} },
        { status: 401 }
      );
    }

    const teams = await Team.find({ 'members.userId': user._id }).lean();
    const teamIds = teams.map((t) => t._id.toString());
    const teamList = teams.map((t) => {
      const member = t.members.find((m) => m.userId.toString() === user._id.toString());
      return { id: t._id.toString(), name: t.name, role: member?.role || user.role };
    });

    const tokenPayload = {
      sub: user._id.toString(),
      email: user.email,
      orgId: user.organizationId.toString(),
      teamIds,
      role: user.role,
    };
    if (user.isSuperAdmin) {
      tokenPayload.isSuperAdmin = true;
    }
    const accessToken = signAccessToken(tokenPayload);

    const rawRefreshToken = crypto.randomBytes(48).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');

    await RefreshToken.create({
      token: hashedToken,
      userId: user._id,
      expiresAt: new Date(Date.now() + JWT_REFRESH_TTL * 1000),
    });

    const isProduction = process.env.NODE_ENV === 'production';
    const response = NextResponse.json({
      accessToken,
      user: {
        id: user._id.toString(),
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        avatarUrl: user.avatarUrl || null,
        role: user.role,
        isSuperAdmin: !!user.isSuperAdmin,
        teams: teamList,
      },
    });

    response.cookies.set('crm_refresh', rawRefreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      path: '/',
      maxAge: JWT_REFRESH_TTL,
    });

    return response;
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Validation failed', details: err.errors },
        { status: 400 }
      );
    }
    console.error('[LOGIN ERROR]', err.message, err.stack);
    return handleApiError(err);
  }
}
