import { Worker } from 'bullmq';
import mongoose from 'mongoose';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/crmgrid';

const redisUrl = new URL(REDIS_URL);
const connection = {
  host: redisUrl.hostname,
  port: parseInt(redisUrl.port || '6379', 10),
  ...(redisUrl.password && { password: decodeURIComponent(redisUrl.password) }),
};

async function connectDB() {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(MONGODB_URI, { maxPoolSize: 5 });
  }
}

const worker = new Worker(
  'email-send',
  async (job) => {
    const { teamId, userId, emailId, to, subject, body, from } = job.data;

    await connectDB();

    const Email = (await import('../models/Email.js')).default;
    const Activity = (await import('../models/Activity.js')).default;
    const EmailAccount = (await import('../models/EmailAccount.js')).default;

    // Send via Resend API
    const { Resend } = await import('resend');
    const resend = new Resend(process.env.RESEND_API_KEY);

    const result = await resend.emails.send({
      from: from || process.env.EMAIL_FROM || 'noreply@crmgrid.com',
      to,
      subject,
      text: body,
    });

    if (result.error) {
      throw new Error(`Resend API error: ${result.error.message}`);
    }

    // Update Email category from OUTBOX to SENT
    if (emailId) {
      await Email.findOneAndUpdate(
        { _id: emailId, teamId },
        { $set: { category: 'SENT', sentAt: new Date() } }
      );
    }

    // Increment sent email count on the user's connected account
    if (userId) {
      await EmailAccount.updateOne(
        { userId },
        { $inc: { sentEmailCount: 1 } }
      );
    }

    // Log EMAIL_SENT activity
    await Activity.create({
      teamId,
      userId,
      type: 'EMAIL_SENT',
      description: `Sent email "${subject}" to ${to}`,
      metadata: {
        to,
        subject,
        resendId: result.data?.id,
      },
    });

    // Invalidate emails cache and email-stats cache
    const redis = (await import('../lib/redis.js')).default;
    let cursor = '0';
    do {
      const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', `emails:${teamId}:*`, 'COUNT', 100);
      cursor = nextCursor;
      if (keys.length > 0) await redis.del(...keys);
    } while (cursor !== '0');
    await redis.del(`team:email-stats:${teamId}`);

    return { sent: true, resendId: result.data?.id };
  },
  { connection, concurrency: 5 }
);

worker.on('completed', (job) => {
  console.log(`Email send job ${job.id} completed:`, job.returnvalue);
});

worker.on('failed', (job, err) => {
  console.error(`Email send job ${job?.id} failed:`, err.message);
});

export default worker;
