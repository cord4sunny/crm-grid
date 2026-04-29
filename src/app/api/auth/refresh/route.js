import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import RefreshToken from '@/models/RefreshToken';
import User from '@/models/User';
import Team from '@/models/Team';
import { signAccessToken } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';

const JWT_REFRESH_TTL = parseInt(process.env.JWT_REFRESH_TTL || '2592000', 10);

export async function POST(req) {
  try {
    const cookieHeader = req.cookies.get('crm_refresh');
    const rawToken = cookieHeader?.value;

    if (!rawToken) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Missing refresh token', details: {} },
        { status: 401 }
      );
    }

    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    await connectDB();

    const storedToken = await RefreshToken.findOne({ token: hashedToken });
    if (!storedToken || storedToken.revokedAt || storedToken.expiresAt < new Date()) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Invalid or expired refresh token', details: {} },
        { status: 401 }
      );
    }

    // Revoke old token
    storedToken.revokedAt = new Date();
    await storedToken.save();

    // Get user and teams
    const user = await User.findById(storedToken.userId).lean();
    if (!user) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'User not found', details: {} },
        { status: 401 }
      );
    }

    // Check if super admin is in switched-org mode via cookie
    const switchedOrgCookie = req.cookies.get('superAdminSwitchedOrgId');
    const switchedOrgId = user.isSuperAdmin && switchedOrgCookie?.value ? switchedOrgCookie.value : null;

    let tokenPayload;
    if (switchedOrgId) {
      // Super admin in switched mode - preserve the switched org context
      const switchedTeams = await Team.find({ organizationId: switchedOrgId }).lean();
      const switchedTeamIds = switchedTeams.map((t) => t._id.toString());
      tokenPayload = {
        sub: user._id.toString(),
        email: user.email,
        orgId: switchedOrgId,
        teamIds: switchedTeamIds,
        role: 'ADMIN',
        isSuperAdmin: true,
        switchedOrg: true,
      };
    } else {
      const teams = await Team.find({ 'members.userId': user._id }).lean();
      const teamIds = teams.map((t) => t._id.toString());
      tokenPayload = {
        sub: user._id.toString(),
        email: user.email,
        orgId: user.organizationId.toString(),
        teamIds,
        role: user.role,
      };
      if (user.isSuperAdmin) {
        tokenPayload.isSuperAdmin = true;
      }
    }
    const accessToken = signAccessToken(tokenPayload);

    // Generate new refresh token
    const newRawToken = crypto.randomBytes(48).toString('hex');
    const newHashedToken = crypto.createHash('sha256').update(newRawToken).digest('hex');

    await RefreshToken.create({
      token: newHashedToken,
      userId: user._id,
      expiresAt: new Date(Date.now() + JWT_REFRESH_TTL * 1000),
    });

    const isProduction = process.env.NODE_ENV === 'production';
    const response = NextResponse.json({ accessToken });

    response.cookies.set('crm_refresh', newRawToken, {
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
