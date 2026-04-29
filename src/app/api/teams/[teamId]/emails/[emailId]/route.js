import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { getGmailToken, gmailGetMessage, gmailModifyLabels, gmailTrash, parseGmailMessage, inlineCidImages } from '@/lib/gmail';

// GET /api/teams/:teamId/emails/:emailId — fetch full email + mark read
export async function GET(req, { params }) {
  try {
    const { teamId, emailId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const { accessToken } = await getGmailToken(payload.sub);

    const [msg] = await Promise.all([
      gmailGetMessage(accessToken, emailId, 'full'),
      gmailModifyLabels(accessToken, emailId, { removeLabelIds: ['UNREAD'] }),
    ]);

    const email = parseGmailMessage(msg, 'full');
    if (email.bodyHtml && email.inlineAttachments?.length) {
      email.bodyHtml = await inlineCidImages(email.bodyHtml, accessToken, emailId, email.inlineAttachments);
    }
    delete email.inlineAttachments;
    return NextResponse.json(email);
  } catch (err) {
    return handleApiError(err);
  }
}

// DELETE /api/teams/:teamId/emails/:emailId — move to trash
export async function DELETE(req, { params }) {
  try {
    const { teamId, emailId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const { accessToken } = await getGmailToken(payload.sub);
    await gmailTrash(accessToken, emailId);

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
