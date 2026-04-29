import crypto from 'crypto';
import connectDB from '@/lib/db';
import EmailAccount from '@/models/EmailAccount';

const ENCRYPTION_KEY = process.env.EMAIL_ENCRYPTION_KEY || 'default-32-byte-key-for-dev-mode!!';

function decrypt(text) {
  const [ivHex, encrypted] = text.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY, 'utf8').subarray(0, 32), iv);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

function encrypt(text) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY, 'utf8').subarray(0, 32), iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

async function refreshAccessToken(refreshToken) {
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
  if (!data.access_token) throw new Error('Failed to refresh Gmail token: ' + JSON.stringify(data));
  return data.access_token;
}

// Returns a valid access token for the user, refreshing if needed
export async function getGmailToken(userId) {
  await connectDB();
  const account = await EmailAccount.findOne({ userId }).lean();
  if (!account) throw { status: 400, error: 'NO_EMAIL_ACCOUNT', message: 'No Gmail account connected' };

  let accessToken = decrypt(account.accessTokenEnc);

  // Test if token is valid with a cheap API call
  const testRes = await fetch('https://www.googleapis.com/oauth2/v1/tokeninfo?access_token=' + accessToken);
  const testData = await testRes.json();

  if (testData.error) {
    // Token expired — refresh it
    const refreshToken = decrypt(account.refreshTokenEnc);
    if (!refreshToken) throw { status: 401, error: 'TOKEN_EXPIRED', message: 'Gmail token expired and no refresh token available' };
    accessToken = await refreshAccessToken(refreshToken);
    // Save new token
    await EmailAccount.updateOne({ userId }, { $set: { accessTokenEnc: encrypt(accessToken) } });
  }

  return { accessToken, email: account.email };
}

// Gmail label → our category
const LABEL_TO_CATEGORY = {
  INBOX: 'INBOX',
  SENT: 'SENT',
  DRAFT: 'DRAFTS',
  SPAM: 'SPAM',
};

export const CATEGORY_TO_LABEL = {
  INBOX: 'INBOX',
  SENT: 'SENT',
  DRAFTS: 'DRAFT',
  OUTBOX: 'SENT',
  ARCHIVE: '-INBOX', // means remove INBOX label
};

// Fetch list of message IDs from Gmail
export async function gmailListMessages(accessToken, { labelIds = ['INBOX'], maxResults = 20, pageToken = null, q = '' }) {
  const url = new URL('https://gmail.googleapis.com/gmail/v1/users/me/messages');
  url.searchParams.set('maxResults', maxResults);
  // Gmail API requires labelIds as repeated params, not comma-joined
  for (const label of labelIds) url.searchParams.append('labelIds', label);
  if (pageToken) url.searchParams.set('pageToken', pageToken);
  if (q) url.searchParams.set('q', q);

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return res.json();
}

// Fetch a single message (metadata only for list, full for detail)
export async function gmailGetMessage(accessToken, messageId, format = 'metadata') {
  const url = new URL(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}`);
  url.searchParams.set('format', format);
  if (format === 'metadata') {
    // metadataHeaders must be repeated params, not comma-joined
    for (const h of ['From', 'To', 'Subject', 'Date']) {
      url.searchParams.append('metadataHeaders', h);
    }
  }
  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return res.json();
}

// Parse a Gmail message into our UI shape
export function parseGmailMessage(msg, format = 'metadata') {
  const headers = msg.payload?.headers || [];
  const get = (name) => headers.find(h => h.name.toLowerCase() === name.toLowerCase())?.value || '';

  const from = get('From');
  const fromMatch = from.match(/^(.*?)\s*<(.+?)>$/) || [null, from, from];
  const senderName = fromMatch[1]?.trim().replace(/^"|"$/g, '') || fromMatch[2];
  const senderEmail = fromMatch[2] || from;

  const labels = msg.labelIds || [];
  const isRead = !labels.includes('UNREAD');
  const isStarred = labels.includes('STARRED');

  let body = '';
  let bodyHtml = '';
  let attachments = [];
  let inlineAttachments = [];
  if (format === 'full') {
    body = extractBody(msg.payload, 'text/plain');
    bodyHtml = extractBody(msg.payload, 'text/html');
    if (!body && bodyHtml) {
      // strip tags for plain text fallback
      body = bodyHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    }
    const all = collectAttachments(msg.payload);
    inlineAttachments = all.filter(a => a.inline && a.contentId);
    attachments = all.filter(a => !a.inline || !a.contentId);
  }

  return {
    id: msg.id,
    threadId: msg.threadId,
    subject: get('Subject') || '(no subject)',
    senderName,
    senderEmail,
    recipientEmail: get('To'),
    sentAt: msg.internalDate ? new Date(parseInt(msg.internalDate)).toISOString() : null,
    preview: msg.snippet || '',
    body: body || msg.snippet || '',
    bodyHtml: bodyHtml || '',
    isRead,
    isStarred,
    hasAttachment: labels.includes('HAS_ATTACHMENT') || checkAttachment(msg.payload),
    labels: labels.filter(l => !l.startsWith('CATEGORY_') && !['INBOX','UNREAD','STARRED','IMPORTANT','HAS_ATTACHMENT','SENT','DRAFT'].includes(l)),
    attachments,
    inlineAttachments,
  };
}

// Walk the MIME tree and collect every part with content (filename or Content-ID).
// `inline` is true when Content-Disposition is "inline" or a Content-ID is set.
function collectAttachments(payload, out = []) {
  if (!payload) return out;

  const partHeaders = payload.headers || [];
  const headerVal = (name) => partHeaders.find(h => h.name.toLowerCase() === name.toLowerCase())?.value || '';
  const contentIdRaw = headerVal('Content-ID');
  const contentId = contentIdRaw ? contentIdRaw.replace(/^<|>$/g, '') : '';
  const dispo = headerVal('Content-Disposition').toLowerCase();
  const isInline = dispo.startsWith('inline') || (!!contentId && !dispo.startsWith('attachment'));

  const hasAttachmentBody = payload.body?.attachmentId && (payload.filename || contentId);
  if (hasAttachmentBody) {
    out.push({
      attachmentId: payload.body.attachmentId,
      filename: payload.filename || (contentId ? `inline-${contentId}` : 'attachment'),
      mimeType: payload.mimeType || 'application/octet-stream',
      sizeBytes: payload.body.size || 0,
      contentId,
      inline: isInline,
    });
  }

  if (payload.parts) {
    for (const part of payload.parts) collectAttachments(part, out);
  }
  return out;
}

function extractBody(payload, preferMime = 'text/html') {
  if (!payload) return '';

  // Direct body — only if mimeType matches or no mimeType
  if (payload.body?.data && (!payload.mimeType || payload.mimeType === preferMime)) {
    return Buffer.from(payload.body.data, 'base64').toString('utf8');
  }

  // Multipart — find preferred mime type
  if (payload.parts) {
    const match = payload.parts.find(p => p.mimeType === preferMime);
    if (match?.body?.data) {
      return Buffer.from(match.body.data, 'base64').toString('utf8');
    }
    // Recurse into nested multipart
    for (const part of payload.parts) {
      const nested = extractBody(part, preferMime);
      if (nested) return nested;
    }
  }
  return '';
}

function checkAttachment(payload) {
  if (!payload) return false;
  if (payload.parts) {
    return payload.parts.some(p => p.filename && p.filename.length > 0);
  }
  return false;
}

// Fetch raw attachment bytes from Gmail. Returns { data: Buffer, size } or null on failure.
export async function gmailGetAttachment(accessToken, messageId, attachmentId) {
  const res = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/attachments/${attachmentId}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) return null;
  const json = await res.json();
  if (!json.data) return null;
  // Gmail returns base64url; convert to Buffer
  const b64 = json.data.replace(/-/g, '+').replace(/_/g, '/');
  return { data: Buffer.from(b64, 'base64'), size: json.size || 0 };
}

// Rewrite cid: references in HTML to data: URIs by fetching each inline attachment.
// Skips silently if a fetch fails so the rest of the email still renders.
export async function inlineCidImages(html, accessToken, messageId, inlineAttachments) {
  if (!html || !inlineAttachments?.length) return html;

  const cidPattern = /(src|background)\s*=\s*(['"])cid:([^'"]+)\2/gi;
  const usedCids = new Set();
  let m;
  while ((m = cidPattern.exec(html)) !== null) usedCids.add(m[3].trim());

  const fetched = await Promise.all(
    inlineAttachments
      .filter(a => usedCids.has(a.contentId))
      .map(async (a) => {
        const r = await gmailGetAttachment(accessToken, messageId, a.attachmentId);
        return r ? { contentId: a.contentId, mimeType: a.mimeType, data: r.data } : null;
      })
  );

  const map = new Map();
  for (const f of fetched) if (f) map.set(f.contentId, f);

  return html.replace(cidPattern, (full, attr, quote, cid) => {
    const hit = map.get(cid.trim());
    if (!hit) return full;
    return `${attr}=${quote}data:${hit.mimeType};base64,${hit.data.toString('base64')}${quote}`;
  });
}

// Send an email via Gmail API
export async function gmailSend(accessToken, { to, cc, bcc, subject, body, from }) {
  const headers = [
    `From: ${from}`,
    `To: ${to}`,
  ];
  if (cc) headers.push(`Cc: ${cc}`);
  if (bcc) headers.push(`Bcc: ${bcc}`);
  headers.push(`Subject: ${subject}`, `MIME-Version: 1.0`, `Content-Type: text/plain; charset=utf-8`, '', body);

  const message = headers.join('\r\n');

  const encoded = Buffer.from(message).toString('base64url');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: encoded }),
  });
  return res.json();
}

// Modify labels (mark read/unread, star, archive, etc)
export async function gmailModifyLabels(accessToken, messageId, { addLabelIds = [], removeLabelIds = [] }) {
  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/modify`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ addLabelIds, removeLabelIds }),
  });
  return res.json();
}

// Trash a message
export async function gmailTrash(accessToken, messageId) {
  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/trash`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return res.json();
}
