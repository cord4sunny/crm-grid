import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/errors';
import connectDB from '@/lib/db';
import EmailAccount from '@/models/EmailAccount';
import LeadEmailAccount from '@/models/LeadEmailAccount';
import { emailSyncQueue } from '@/lib/queue';
import { encryptToken } from '@/lib/leadGmail';
import crypto from 'crypto';

const ENCRYPTION_KEY = process.env.EMAIL_ENCRYPTION_KEY || 'default-32-byte-key-for-dev-mode!';

// Used only for Inbox flow (keeps existing behavior identical)
function encrypt(text) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY, 'utf8').subarray(0, 32), iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

// GET /api/email/connect/gmail/callback — single OAuth2 callback for both Inbox and Lead flows
// state = "userId"         → Inbox flow
// state = "userId:teamId"  → Lead Communications flow
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get('code');
  const rawState = searchParams.get('state');
  const error = searchParams.get('error');

  // Extract returnTo from state (pipe-separated suffix)
  // Lead flow state: "userId:teamId" or "userId:teamId|returnTo"
  // Inbox flow state: "userId" or "userId|returnTo"
  let state = rawState;
  let returnTo = '';
  if (rawState && rawState.includes('|')) {
    const pipeIdx = rawState.indexOf('|');
    state = rawState.substring(0, pipeIdx);
    returnTo = rawState.substring(pipeIdx + 1);
  }

  // Detect which flow based on state format
  const isLeadFlow = state && state.includes(':');

  const inboxRedirect = new URL(returnTo || '/dashboard#inbox', process.env.NEXT_PUBLIC_APP_URL);
  const leadsRedirect = new URL(returnTo || '/dashboard#leads', process.env.NEXT_PUBLIC_APP_URL);
  const errorRedirect = isLeadFlow ? leadsRedirect : inboxRedirect;

  try {
    if (error || !code || !state) {
      return NextResponse.redirect(errorRedirect);
    }

    const redirectUri =
      process.env.GOOGLE_REDIRECT_URI ||
      `${process.env.NEXT_PUBLIC_APP_URL}/api/email/connect/gmail/callback`;

    // Exchange code for tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    const tokens = await tokenRes.json();
    if (!tokens.access_token) {
      console.error('Gmail token exchange failed:', JSON.stringify(tokens));
      const url = isLeadFlow
        ? new URL('/dashboard?lead_email_error=token_failed#leads', process.env.NEXT_PUBLIC_APP_URL)
        : new URL('/dashboard?email_error=token_failed#inbox', process.env.NEXT_PUBLIC_APP_URL);
      return NextResponse.redirect(url);
    }

    // Get Gmail address from Google
    const profileRes = await fetch('https://www.googleapis.com/gmail/v1/users/me/profile', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const profile = await profileRes.json();
    if (!profile.emailAddress) {
      console.error('Gmail profile fetch failed:', JSON.stringify(profile));
      const url = isLeadFlow
        ? new URL('/dashboard?lead_email_error=profile_failed#leads', process.env.NEXT_PUBLIC_APP_URL)
        : new URL('/dashboard?email_error=profile_failed#inbox', process.env.NEXT_PUBLIC_APP_URL);
      return NextResponse.redirect(url);
    }

    await connectDB();

    if (isLeadFlow) {
      // ── Lead Communications flow ──────────────────────────────────────────
      // state still carries teamId for legacy/returnTo reasons but storage is per-user
      const [userId] = state.split(':');

      await LeadEmailAccount.findOneAndUpdate(
        { userId },
        {
          $set: {
            userId,
            provider: 'gmail',
            email: profile.emailAddress,
            accessTokenEnc: encryptToken(tokens.access_token),
            refreshTokenEnc: encryptToken(tokens.refresh_token || ''),
            updatedAt: new Date(),
          },
        },
        { upsert: true, new: true, runValidators: false }
      );

      // Redirect back to the page user was on, or default to leads list
      const leadSuccessUrl = returnTo
        ? new URL(`${returnTo}${returnTo.includes('?') ? '&' : '?'}lead_email_connected=1`, process.env.NEXT_PUBLIC_APP_URL)
        : new URL('/dashboard?lead_email_connected=1#leads', process.env.NEXT_PUBLIC_APP_URL);
      return NextResponse.redirect(leadSuccessUrl);
    } else {
      // ── Inbox flow — original behavior, untouched ─────────────────────────
      const userId = state;

      const savedAccount = await EmailAccount.findOneAndUpdate(
        { userId },
        {
          $set: {
            userId,
            provider: 'gmail',
            email: profile.emailAddress,
            accessTokenEnc: encrypt(tokens.access_token),
            refreshTokenEnc: encrypt(tokens.refresh_token || ''),
            syncedAt: null,
          },
        },
        { upsert: true, new: true, runValidators: false }
      );
      console.log('EmailAccount saved:', savedAccount?._id, 'for userId:', userId);

      // Trigger initial sync (non-critical)
      try {
        await emailSyncQueue.add('sync-emails', { userId });
      } catch (queueErr) {
        console.error('Failed to queue initial email sync:', queueErr);
      }

      // Redirect back to the page user was on, or default to inbox
      const inboxSuccessUrl = returnTo
        ? new URL(returnTo, process.env.NEXT_PUBLIC_APP_URL)
        : new URL('/dashboard#inbox', process.env.NEXT_PUBLIC_APP_URL);
      return NextResponse.redirect(inboxSuccessUrl);
    }
  } catch (err) {
    console.error('Gmail OAuth callback error:', err);
    return NextResponse.redirect(errorRedirect);
  }
}
