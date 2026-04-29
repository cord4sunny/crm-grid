import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound } from '@/lib/errors';
import connectDB from '@/lib/db';
import LeadEmailAccount from '@/models/LeadEmailAccount';

// GET /api/teams/:teamId/lead-email-account
// Returns connected account info (no tokens) for the current user + team
export async function GET(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const account = await LeadEmailAccount.findOne({ userId: payload.sub })
      .select('-accessTokenEnc -refreshTokenEnc')
      .lean();

    if (!account) {
      return NextResponse.json({ connected: false });
    }

    return NextResponse.json({
      connected: true,
      provider: account.provider,
      email: account.email,
      updatedAt: account.updatedAt,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

// DELETE /api/teams/:teamId/lead-email-account
// Disconnects Gmail for this user + team
export async function DELETE(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const account = await LeadEmailAccount.findOneAndDelete({
      userId: payload.sub,
    });
    if (!account) throwNotFound('No lead email account connected');

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
