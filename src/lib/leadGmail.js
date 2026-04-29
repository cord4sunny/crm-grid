import crypto from 'crypto';
import connectDB from '@/lib/db';
import LeadEmailAccount from '@/models/LeadEmailAccount';

const ENCRYPTION_KEY = process.env.EMAIL_ENCRYPTION_KEY || 'default-32-byte-key-for-dev-mode!!';

export function encryptToken(text) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(
    'aes-256-cbc',
    Buffer.from(ENCRYPTION_KEY, 'utf8').subarray(0, 32),
    iv
  );
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

export function decryptToken(text) {
  const [ivHex, encrypted] = text.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const decipher = crypto.createDecipheriv(
    'aes-256-cbc',
    Buffer.from(ENCRYPTION_KEY, 'utf8').subarray(0, 32),
    iv
  );
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

async function refreshLeadAccessToken(refreshToken) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const data = await res.json();
  if (!data.access_token) {
    throw new Error('Failed to refresh lead Gmail token: ' + JSON.stringify(data));
  }
  return data.access_token;
}

// Returns a valid access token for userId, refreshing if needed
export async function getLeadGmailToken(userId) {
  await connectDB();
  const account = await LeadEmailAccount.findOne({ userId }).lean();
  if (!account) {
    throw { status: 400, error: 'NO_LEAD_EMAIL_ACCOUNT', message: 'No Gmail account connected for lead communications' };
  }

  let accessToken = decryptToken(account.accessTokenEnc);

  // Validate token with a cheap call
  const testRes = await fetch(
    'https://www.googleapis.com/oauth2/v1/tokeninfo?access_token=' + accessToken
  );
  const testData = await testRes.json();

  if (testData.error) {
    const refreshToken = decryptToken(account.refreshTokenEnc);
    if (!refreshToken) {
      throw { status: 401, error: 'TOKEN_EXPIRED', message: 'Lead Gmail token expired and no refresh token' };
    }
    accessToken = await refreshLeadAccessToken(refreshToken);
    await LeadEmailAccount.updateOne(
      { userId },
      { $set: { accessTokenEnc: encryptToken(accessToken), updatedAt: new Date() } }
    );
  }

  return { accessToken, email: account.email };
}
