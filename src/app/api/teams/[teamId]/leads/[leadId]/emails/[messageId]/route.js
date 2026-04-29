import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound } from '@/lib/errors';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import { getLeadGmailToken } from '@/lib/leadGmail';
import { gmailGetMessage, parseGmailMessage } from '@/lib/gmail';

// GET /api/teams/:teamId/leads/:leadId/emails/:messageId
// Fetch full email body for reading
export async function GET(req, { params }) {
  try {
    const { teamId, leadId, messageId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    const { accessToken } = await getLeadGmailToken(payload.sub);

    const message = await gmailGetMessage(accessToken, messageId, 'full');
    if (message.error) {
      return NextResponse.json(
        { error: 'GMAIL_ERROR', message: message.error.message || 'Failed to fetch email' },
        { status: 502 }
      );
    }

    const email = parseGmailMessage(message, 'full');
    return NextResponse.json({ email });
  } catch (err) {
    return handleApiError(err);
  }
}
