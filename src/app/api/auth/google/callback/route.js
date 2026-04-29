import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import User from '@/models/User';
import Organization from '@/models/Organization';
import Team from '@/models/Team';
import Pipeline from '@/models/Pipeline';
import RefreshToken from '@/models/RefreshToken';
import { signAccessToken } from '@/lib/auth';

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
const GOOGLE_REDIRECT_URI = `${APP_URL}/api/auth/google/callback`;
const JWT_REFRESH_TTL = parseInt(process.env.JWT_REFRESH_TTL || '2592000', 10);

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get('code');
    const state = searchParams.get('state');
    const error = searchParams.get('error');

    // User denied consent or error from Google
    if (error) {
      return NextResponse.redirect(`${APP_URL}/login?error=google_denied`);
    }

    // Validate state to prevent CSRF
    const storedState = req.cookies.get('google_oauth_state')?.value;
    if (!state || !storedState || state !== storedState) {
      return NextResponse.redirect(`${APP_URL}/login?error=invalid_state`);
    }

    if (!code) {
      return NextResponse.redirect(`${APP_URL}/login?error=no_code`);
    }

    // Exchange code for tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: GOOGLE_REDIRECT_URI,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      console.error('[GOOGLE AUTH] Token exchange failed:', await tokenRes.text());
      return NextResponse.redirect(`${APP_URL}/login?error=token_exchange_failed`);
    }

    const tokens = await tokenRes.json();

    // Get user info from Google
    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });

    if (!userInfoRes.ok) {
      return NextResponse.redirect(`${APP_URL}/login?error=userinfo_failed`);
    }

    const googleUser = await userInfoRes.json();
    // googleUser: { id, email, name, given_name, family_name, picture, verified_email }

    await connectDB();

    let user = await User.findOne({ email: googleUser.email });

    if (user) {
      // Existing user — link Google account if not already linked
      if (!user.googleId) {
        user.googleId = googleUser.id;
        if (googleUser.picture && !user.avatarUrl) {
          user.avatarUrl = googleUser.picture;
        }
        user.isEmailVerified = true; // Google verified their email
        await user.save();
      }

      // Generate JWT tokens for existing user
      const teams = await Team.find({ 'members.userId': user._id }).lean();
      const teamIds = teams.map((t) => t._id.toString());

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
      const response = NextResponse.redirect(
        `${APP_URL}/auth/google-success?token=${accessToken}&new=false`
      );

      response.cookies.set('crm_refresh', rawRefreshToken, {
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax',
        path: '/',
        maxAge: JWT_REFRESH_TTL,
      });

      response.cookies.delete('google_oauth_state');
      return response;
    }

    // New user — redirect to org setup page instead of auto-creating
    // Store Google user info in a short-lived signed token so the setup page can complete registration
    const googleSetupToken = signAccessToken({
      googleId: googleUser.id,
      email: googleUser.email,
      firstName: googleUser.given_name || googleUser.name?.split(' ')[0] || 'User',
      lastName: googleUser.family_name || googleUser.name?.split(' ').slice(1).join(' ') || '',
      avatarUrl: googleUser.picture || null,
      purpose: 'google_setup',
    });

    const response = NextResponse.redirect(
      `${APP_URL}/auth/google-setup?token=${encodeURIComponent(googleSetupToken)}`
    );

    response.cookies.delete('google_oauth_state');
    return response;
  } catch (err) {
    console.error('[GOOGLE AUTH CALLBACK ERROR]', err.message, err.stack);
    return NextResponse.redirect(`${APP_URL}/login?error=server_error`);
  }
}
