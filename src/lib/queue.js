import { Queue } from 'bullmq';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

const redisUrl = new URL(REDIS_URL);
const connectionOpts = {
  connection: {
    host: redisUrl.hostname,
    port: parseInt(redisUrl.port || '6379', 10),
    ...(redisUrl.password && { password: decodeURIComponent(redisUrl.password) }),
  },
};

export const bulkImportQueue = new Queue('bulk-import', connectionOpts);
export const emailSyncQueue = new Queue('email-sync', connectionOpts);
export const dashboardRefreshQueue = new Queue('dashboard-refresh', connectionOpts);
export const emailSendQueue = new Queue('email-send', connectionOpts);
export const followUpReminderQueue = new Queue('follow-up-reminder', connectionOpts);
