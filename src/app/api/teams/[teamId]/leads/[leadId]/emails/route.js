import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError, throwNotFound } from '@/lib/errors';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import KeyContact from '@/models/KeyContact';
import { getLeadGmailToken } from '@/lib/leadGmail';
import { gmailListMessages, gmailGetMessage, parseGmailMessage } from '@/lib/gmail';
import { z } from 'zod';
import { gmailSend } from '@/lib/gmail';

// GET /api/teams/:teamId/leads/:leadId/emails?tab=unread|read|sent&cursor=...
// Fetches emails from Gmail live, filtered to this lead's email + all key contacts
export async function GET(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    // Collect all relevant email addresses: lead's own email + all key contacts
    const keyContacts = await KeyContact.find({ leadId, teamId }).lean();
    const allEmails = [
      ...(lead.email ? [lead.email] : []),
      ...keyContacts.map((c) => c.email).filter(Boolean),
    ];

    // Deduplicate
    const uniqueEmails = [...new Set(allEmails)];

    if (uniqueEmails.length === 0) {
      return NextResponse.json({ emails: [], nextCursor: null, hasMore: false });
    }

    const { searchParams } = new URL(req.url);
    const tab = searchParams.get('tab') || 'unread'; // unread | read | sent
    const limit = Math.min(parseInt(searchParams.get('limit') || '20', 10), 50);
    const pageToken = searchParams.get('cursor') || null;

    const { accessToken } = await getLeadGmailToken(payload.sub);

    // Build Gmail OR query across all emails for this lead
    // e.g. {from:a@x.com OR from:b@y.com} is:unread
    const buildOrQuery = (prefix) =>
      uniqueEmails.length === 1
        ? `${prefix}:${uniqueEmails[0]}`
        : `{${uniqueEmails.map((e) => `${prefix}:${e}`).join(' OR ')}}`;

    let q = '';

    if (tab === 'sent') {
      // Emails we sent TO any of these addresses
      q = `in:sent (${uniqueEmails.map((e) => `to:${e}`).join(' OR ')})`;
    } else if (tab === 'read') {
      // Read emails FROM any of these addresses
      q = `in:inbox is:read (${uniqueEmails.map((e) => `from:${e}`).join(' OR ')})`;
    } else {
      // Unread emails FROM any of these addresses (default)
      q = `in:inbox is:unread (${uniqueEmails.map((e) => `from:${e}`).join(' OR ')})`;
    }

    const listData = await gmailListMessages(accessToken, {
      labelIds: [],
      maxResults: limit,
      pageToken,
      q,
    });

    if (!listData.messages || listData.messages.length === 0) {
      return NextResponse.json({ emails: [], nextCursor: null, hasMore: false });
    }

    const messages = await Promise.all(
      listData.messages.map((m) => gmailGetMessage(accessToken, m.id, 'metadata'))
    );

    const emails = messages.map((m) => parseGmailMessage(m, 'metadata'));
    const nextCursor = listData.nextPageToken || null;

    return NextResponse.json({
      emails,
      nextCursor,
      hasMore: !!nextCursor,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

// POST /api/teams/:teamId/leads/:leadId/emails
// Compose and send an email to this lead
const composeSchema = z.object({
  subject: z.string().min(1).max(500),
  body: z.string().min(1).max(50000),
  to: z.string().email().optional(),
});

export async function POST(req, { params }) {
  try {
    const { teamId, leadId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const lead = await Lead.findOne({ _id: leadId, teamId }).lean();
    if (!lead) throwNotFound('Lead not found');

    // Determine send-to: use explicit `to` from body, fallback to lead.email
    const data = composeSchema.parse(await req.json());
    const toEmail = data.to || lead.email;
    if (!toEmail) {
      return NextResponse.json(
        { error: 'NO_RECIPIENT', message: 'No email address to send to. Add a key contact or set the lead email.' },
        { status: 400 }
      );
    }

    const { accessToken, email: fromEmail } = await getLeadGmailToken(payload.sub);

    const result = await gmailSend(accessToken, {
      to: toEmail,
      subject: data.subject,
      body: data.body,
      from: fromEmail,
    });

    if (result.error) {
      throw { status: 502, error: 'GMAIL_SEND_FAILED', message: result.error.message || 'Failed to send email' };
    }

    return NextResponse.json(
      { success: true, messageId: result.id, threadId: result.threadId },
      { status: 201 }
    );
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid email data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
