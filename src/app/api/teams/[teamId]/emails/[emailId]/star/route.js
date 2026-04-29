import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { getGmailToken, gmailGetMessage, gmailModifyLabels } from '@/lib/gmail';

// PATCH /api/teams/:teamId/emails/:emailId/star — toggle starred
export async function PATCH(req, { params }) {
  try {
    const { teamId, emailId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const { accessToken } = await getGmailToken(payload.sub);

    const msg = await gmailGetMessage(accessToken, emailId, 'metadata');
    const isStarred = msg.labelIds?.includes('STARRED');

    await gmailModifyLabels(accessToken, emailId, {
      addLabelIds: isStarred ? [] : ['STARRED'],
      removeLabelIds: isStarred ? ['STARRED'] : [],
    });

    return NextResponse.json({ success: true, isStarred: !isStarred });
  } catch (err) {
    return handleApiError(err);
  }
}
