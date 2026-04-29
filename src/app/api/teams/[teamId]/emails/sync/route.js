import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { getGmailToken } from '@/lib/gmail';

// POST /api/teams/:teamId/emails/sync — verify Gmail connection and signal frontend to refetch
export async function POST(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    // Verify the Gmail token is still valid
    await getGmailToken(payload.sub);

    // No DB sync needed — emails are fetched live from Gmail API
    return NextResponse.json({ jobId: null, status: 'live', message: 'Emails are fetched live from Gmail' }, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
