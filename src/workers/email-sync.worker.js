import { Worker } from 'bullmq';
import mongoose from 'mongoose';
import Email from '../models/Email.js';
import EmailAccount from '../models/EmailAccount.js';
import Activity from '../models/Activity.js';
import crypto from 'crypto';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const MONGODB_URI = process.env.MONGODB_URI;
const ENCRYPTION_KEY = process.env.EMAIL_ENCRYPTION_KEY || 'default-32-byte-key-for-dev-mode!';

function decrypt(encryptedText) {
  const [ivHex, encrypted] = encryptedText.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY, 'utf8').subarray(0, 32), iv);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

async function connectDB() {
  if (mongoose.connection.readyState === 1) return;
  await mongoose.connect(MONGODB_URI, { maxPoolSize: 5 });
}

const worker = new Worker(
  'email-sync',
  async (job) => {
    const { teamId, userId } = job.data;

    await connectDB();

    const account = await EmailAccount.findOne({ userId }).lean();
    if (!account) {
      throw new Error('No email account found for user');
    }

    try {
      const accessToken = decrypt(account.accessTokenEnc);

      // Fetch messages since last sync
      let listUrl = 'https://www.googleapis.com/gmail/v1/users/me/messages?maxResults=50';
      if (account.syncedAt) {
        const afterEpoch = Math.floor(new Date(account.syncedAt).getTime() / 1000);
        listUrl += `&q=after:${afterEpoch}`;
      }

      const listRes = await fetch(listUrl, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!listRes.ok) {
        throw new Error(`Gmail API error: ${listRes.status}`);
      }

      const listData = await listRes.json();
      const messages = listData.messages || [];

      let synced = 0;
      for (let i = 0; i < messages.length; i++) {
        const msgId = messages[i].id;

        // Fetch full message
        const msgRes = await fetch(
          `https://www.googleapis.com/gmail/v1/users/me/messages/${msgId}`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );

        if (!msgRes.ok) continue;

        const msgData = await msgRes.json();
        const hdrs = msgData.payload?.headers || [];
        const getHeader = (name) => hdrs.find(h => h.name.toLowerCase() === name.toLowerCase())?.value || '';

        const subject = getHeader('Subject');
        const from = getHeader('From');
        const to = getHeader('To');
        const date = getHeader('Date');

        // Parse sender
        const senderMatch = from.match(/^(.+?)\s*<(.+?)>$/) || [null, from, from];
        const senderName = (senderMatch[1] || '').replace(/"/g, '').trim();
        const senderEmail = (senderMatch[2] || from).trim();

        const preview = msgData.snippet || '';

        // Get body
        let body = '';
        const parts = msgData.payload?.parts || [];
        const textPart = parts.find(p => p.mimeType === 'text/plain');
        if (textPart?.body?.data) {
          body = Buffer.from(textPart.body.data, 'base64url').toString('utf8');
        } else if (msgData.payload?.body?.data) {
          body = Buffer.from(msgData.payload.body.data, 'base64url').toString('utf8');
        }

        // Handle attachments — download and upload to S3
        const attachmentParts = parts.filter(p => p.filename && p.filename.length > 0);
        const hasAttachment = attachmentParts.length > 0;
        const attachments = [];

        for (const att of attachmentParts) {
          try {
            const attId = att.body?.attachmentId;
            if (!attId) continue;

            const attRes = await fetch(
              `https://www.googleapis.com/gmail/v1/users/me/messages/${msgId}/attachments/${attId}`,
              { headers: { Authorization: `Bearer ${accessToken}` } }
            );
            if (!attRes.ok) continue;

            const attData = await attRes.json();
            const fileBuffer = Buffer.from(attData.data, 'base64url');

            // Upload to S3 if configured
            const storageKey = `emails/${teamId}/${msgId}/${att.filename}`;

            if (process.env.AWS_S3_BUCKET) {
              const { S3Client, PutObjectCommand } = await import('@aws-sdk/client-s3');
              const s3 = new S3Client({ region: process.env.AWS_REGION || 'us-east-1' });
              await s3.send(new PutObjectCommand({
                Bucket: process.env.AWS_S3_BUCKET,
                Key: storageKey,
                Body: fileBuffer,
                ContentType: att.mimeType || 'application/octet-stream',
              }));
            }

            attachments.push({
              filename: att.filename,
              storageKey,
              sizeBytes: fileBuffer.length,
              mimeType: att.mimeType || 'application/octet-stream',
            });
          } catch (attErr) {
            console.error(`Failed to process attachment ${att.filename}:`, attErr.message);
          }
        }

        const labels = msgData.labelIds || [];
        const isRead = !labels.includes('UNREAD');

        let category = 'INBOX';
        if (labels.includes('SENT')) category = 'SENT';
        else if (labels.includes('DRAFT')) category = 'DRAFTS';
        else if (labels.includes('TRASH')) continue; // Skip trashed

        // Upsert email (handles re-syncs gracefully)
        await Email.findOneAndUpdate(
          { accountId: account._id, messageId: msgId },
          {
            teamId: teamId || account.userId,
            accountId: account._id,
            messageId: msgId,
            subject,
            senderName,
            senderEmail,
            recipientEmail: to,
            preview,
            body,
            category,
            isRead,
            isStarred: labels.includes('STARRED'),
            hasAttachment,
            attachments,
            sentAt: date ? new Date(date) : new Date(),
          },
          { upsert: true, new: true }
        );

        synced++;
        await job.updateProgress(Math.round(((i + 1) / messages.length) * 100));
      }

      // Update syncedAt
      await EmailAccount.updateOne(
        { _id: account._id },
        { $set: { syncedAt: new Date() } }
      );

      // Invalidate emails cache (SCAN-based)
      const redis = (await import('../lib/redis.js')).default;
      let scanCursor = '0';
      do {
        const [nextCursor, keys] = await redis.scan(scanCursor, 'MATCH', `emails:${teamId}:*`, 'COUNT', 100);
        scanCursor = nextCursor;
        if (keys.length > 0) await redis.del(...keys);
      } while (scanCursor !== '0');

      return { synced, total: messages.length };
    } catch (err) {
      console.error('Email sync error:', err);
      throw err;
    }
  },
  {
    connection: {
      host: new URL(REDIS_URL).hostname,
      port: parseInt(new URL(REDIS_URL).port || '6379', 10),
      ...(new URL(REDIS_URL).password && { password: decodeURIComponent(new URL(REDIS_URL).password) }),
    },
    concurrency: 2,
  }
);

worker.on('completed', (job, result) => {
  console.log(`Email sync job ${job.id} completed:`, result);
});

worker.on('failed', (job, err) => {
  console.error(`Email sync job ${job?.id} failed:`, err.message);
});

export default worker;
