import { NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { handleApiError, throwNotFound } from '@/lib/errors';
import connectDB from '@/lib/db';
import EmailAccount from '@/models/EmailAccount';

// GET /api/users/me/email-account — return connected account (no tokens)
export async function GET(req) {
  try {
    const payload = verifyToken(req);

    await connectDB();

    const account = await EmailAccount.findOne({ userId: payload.sub })
      .select('-accessTokenEnc -refreshTokenEnc')
      .lean();

    if (!account) {
      return NextResponse.json({ connected: false });
    }

    return NextResponse.json({
      connected: true,
      provider: account.provider,
      email: account.email,
      syncedAt: account.syncedAt,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

// DELETE /api/users/me/email-account — disconnect
export async function DELETE(req) {
  try {
    const payload = verifyToken(req);

    await connectDB();

    const account = await EmailAccount.findOneAndDelete({ userId: payload.sub });
    if (!account) throwNotFound('No email account connected');

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
