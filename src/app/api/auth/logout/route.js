import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import RefreshToken from '@/models/RefreshToken';
import { verifyToken } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';

export async function POST(req) {
  try {
    const payload = verifyToken(req);

    const cookieHeader = req.cookies.get('crm_refresh');
    const rawToken = cookieHeader?.value;

    if (rawToken) {
      const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
      await connectDB();
      await RefreshToken.updateOne(
        { token: hashedToken },
        { revokedAt: new Date() }
      );
    }

    const response = NextResponse.json({ message: 'Logged out successfully' });

    response.cookies.set('crm_refresh', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });

    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
