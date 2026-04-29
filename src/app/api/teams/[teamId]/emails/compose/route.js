import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { getGmailToken, gmailSend } from '@/lib/gmail';
import { connectDB } from '@/lib/db';
import { cacheInvalidate } from '@/lib/cache';
import EmailAccount from '@/models/EmailAccount';
import Activity from '@/models/Activity';
import { z } from 'zod';

const composeSchema = z.object({
  to: z.array(z.string().email()).min(1),
  cc: z.array(z.string().email()).optional().default([]),
  bcc: z.array(z.string().email()).optional().default([]),
  subject: z.string().min(1).max(500),
  body: z.string().min(1).max(50000),
});

// POST /api/teams/:teamId/emails/compose
export async function POST(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const data = composeSchema.parse(await req.json());

    const { accessToken, email: fromEmail } = await getGmailToken(payload.sub);

    const result = await gmailSend(accessToken, {
      to: data.to.join(', '),
      cc: data.cc.join(', '),
      bcc: data.bcc.join(', '),
      subject: data.subject,
      body: data.body,
      from: fromEmail,
    });

    if (result.error) {
      throw { status: 502, error: 'GMAIL_SEND_FAILED', message: result.error.message || 'Failed to send email' };
    }

    // Increment sent email count and log activity
    await connectDB();
    await Promise.all([
      EmailAccount.updateOne(
        { userId: payload.sub },
        { $inc: { sentEmailCount: 1 } }
      ),
      Activity.create({
        teamId,
        userId: payload.sub,
        type: 'EMAIL_SENT',
        description: `Sent email "${data.subject}" to ${data.to.join(', ')}`,
        metadata: {
          to: data.to.join(', '),
          subject: data.subject,
          messageId: result.id,
        },
      }),
    ]);

    // Invalidate all email-stats cache variants for this team
    await cacheInvalidate(`team:email-stats:${teamId}:*`);

    return NextResponse.json({ success: true, messageId: result.id, threadId: result.threadId }, { status: 201 });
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
