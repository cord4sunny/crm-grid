import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { getGmailToken, gmailListMessages, gmailGetMessage, parseGmailMessage, CATEGORY_TO_LABEL } from '@/lib/gmail';

const CATEGORY_LABEL = {
  INBOX: { labelIds: ['INBOX'] },
  SENT: { labelIds: ['SENT'] },
  DRAFTS: { labelIds: ['DRAFT'] },
  OUTBOX: { labelIds: ['SENT'] },
  ARCHIVE: { labelIds: [], q: '-in:inbox -in:trash -in:spam' },
  SPAM: { labelIds: ['SPAM'] },
};

// GET /api/teams/:teamId/emails?category=INBOX&pageToken=...&q=...
export async function GET(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category') || 'INBOX';
    const limit = Math.min(parseInt(searchParams.get('limit') || '20', 10), 50);
    const pageToken = searchParams.get('cursor') || null;
    const searchQuery = searchParams.get('q') || '';

    const { accessToken } = await getGmailToken(payload.sub);

    const labelConfig = CATEGORY_LABEL[category] || CATEGORY_LABEL.INBOX;
    const q = searchQuery || labelConfig.q || '';

    const listData = await gmailListMessages(accessToken, {
      labelIds: labelConfig.labelIds,
      maxResults: limit,
      pageToken,
      q,
    });

    if (!listData.messages || listData.messages.length === 0) {
      return NextResponse.json({ emails: [], nextCursor: null, hasMore: false, unreadCount: 0 });
    }

    // Fetch metadata for all messages in parallel
    const messages = await Promise.all(
      listData.messages.map(m => gmailGetMessage(accessToken, m.id, 'metadata'))
    );

    const emails = messages.map(m => parseGmailMessage(m, 'metadata'));

    const unreadCount = emails.filter(e => !e.isRead).length;
    const nextCursor = listData.nextPageToken || null;

    return NextResponse.json({
      emails,
      nextCursor,
      hasMore: !!nextCursor,
      unreadCount,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
