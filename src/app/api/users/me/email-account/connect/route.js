import { NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';

// POST /api/users/me/email-account/connect — start Gmail OAuth redirect
export async function POST(req) {
  try {
    const payload = verifyToken(req);

    const body = await req.json().catch(() => ({}));
    const returnTo = body.returnTo || '';

    const clientId = process.env.GOOGLE_CLIENT_ID;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${process.env.NEXT_PUBLIC_APP_URL}/api/email/connect/gmail/callback`;

    const scopes = [
      'https://www.googleapis.com/auth/gmail.readonly',
      'https://www.googleapis.com/auth/gmail.send',
    ];

    // State format: userId|returnTo (pipe-separated returnTo)
    const state = returnTo
      ? `${payload.sub}|${returnTo}`
      : payload.sub;

    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', clientId);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', scopes.join(' '));
    authUrl.searchParams.set('access_type', 'offline');
    authUrl.searchParams.set('prompt', 'consent');
    authUrl.searchParams.set('state', state);

    return NextResponse.json({ authUrl: authUrl.toString() });
  } catch (err) {
    return handleApiError(err);
  }
}
