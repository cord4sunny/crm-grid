import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { getGmailToken, gmailGetMessage, gmailModifyLabels, parseGmailMessage } from '@/lib/gmail';

// PATCH /api/teams/:teamId/emails/:emailId/read — toggle read/unread
export async function PATCH(req, { params }) {
  try {
    const { teamId, emailId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const { accessToken } = await getGmailToken(payload.sub);

    // Check current state
    const msg = await gmailGetMessage(accessToken, emailId, 'metadata');
    const isUnread = msg.labelIds?.includes('UNREAD');

    await gmailModifyLabels(accessToken, emailId, {
      addLabelIds: isUnread ? [] : ['UNREAD'],
      removeLabelIds: isUnread ? ['UNREAD'] : [],
    });

    return NextResponse.json({ success: true, isRead: isUnread });
  } catch (err) {
    return handleApiError(err);
  }
}
