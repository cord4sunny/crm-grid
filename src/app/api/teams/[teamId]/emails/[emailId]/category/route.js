import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { getGmailToken, gmailModifyLabels } from '@/lib/gmail';
import { z } from 'zod';

const categorySchema = z.object({
  category: z.enum(['INBOX', 'DRAFTS', 'OUTBOX', 'SENT', 'ARCHIVE']),
});

// PATCH /api/teams/:teamId/emails/:emailId/category — move to category
export async function PATCH(req, { params }) {
  try {
    const { teamId, emailId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const body = await req.json();
    const { category } = categorySchema.parse(body);

    const { accessToken } = await getGmailToken(payload.sub);

    // Map category to Gmail label changes
    const labelChanges = {
      INBOX: { addLabelIds: ['INBOX'], removeLabelIds: [] },
      ARCHIVE: { addLabelIds: [], removeLabelIds: ['INBOX'] },
      SENT: { addLabelIds: ['SENT'], removeLabelIds: [] },
      DRAFTS: { addLabelIds: ['DRAFT'], removeLabelIds: [] },
      OUTBOX: { addLabelIds: ['SENT'], removeLabelIds: [] },
    };

    const changes = labelChanges[category] || labelChanges.ARCHIVE;
    await gmailModifyLabels(accessToken, emailId, changes);

    return NextResponse.json({ success: true, category });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid category', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
