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

const DEFAULT_AFTER_GAP_MINUTES = 120;

async function connectDB() {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(MONGODB_URI, { maxPoolSize: 10 });
  }
}

const worker = new Worker(
  'follow-up-reminder',
  async () => {
    await connectDB();
    const Lead = (await import('../models/Lead.js')).default;
    const Team = (await import('../models/Team.js')).default;
    const Notification = (await import('../models/Notification.js')).default;

    const now = new Date();

    const candidates = await Lead.find({
      'followUp.status': 'pending',
      'followUp.scheduledAt': { $lte: now },
    })
      .select('_id teamId ownerId title followUp.scheduledAt')
      .lean();

    if (candidates.length === 0) return { scanned: 0, missed: 0 };

    const teamIds = [...new Set(candidates.map((l) => l.teamId.toString()))];
    const teams = await Team.find({ _id: { $in: teamIds } })
      .select('settings members')
      .lean();
    const teamMap = new Map(teams.map((t) => [t._id.toString(), t]));

    let missedCount = 0;

    for (const lead of candidates) {
      const team = teamMap.get(lead.teamId.toString());
      const afterGapMinutes =
        team?.settings?.followUpReminder?.afterGapMinutes ?? DEFAULT_AFTER_GAP_MINUTES;
      const windowEnd = new Date(
        new Date(lead.followUp.scheduledAt).getTime() + afterGapMinutes * 60 * 1000
      );
      if (now < windowEnd) continue;

      const update = await Lead.updateOne(
        { _id: lead._id, 'followUp.status': 'pending' },
        {
          $set: {
            'followUp.status': 'missed',
            'followUp.notifiedAdminAt': now,
          },
        }
      );
      if (update.modifiedCount === 0) continue;

      const admins = (team?.members || [])
        .filter((m) => m.role === 'ADMIN')
        .map((m) => m.userId);

      if (admins.length > 0) {
        const docs = admins.map((userId) => ({
          userId,
          teamId: lead.teamId,
          type: 'follow_up_missed',
          leadId: lead._id,
          leadName: lead.title,
          message: `Follow-up missed for "${lead.title}"`,
        }));
        await Notification.insertMany(docs, { ordered: false }).catch(() => {});
      }

      missedCount += 1;
    }

    return { scanned: candidates.length, missed: missedCount };
  },
  { connection, concurrency: 1 }
);

worker.on('completed', (job, result) => {
  if (result?.missed > 0) {
    console.log(
      `[follow-up-reminder] job ${job.id} scanned ${result.scanned}, marked ${result.missed} missed`
    );
  }
});

worker.on('failed', (job, err) => {
  console.error(`[follow-up-reminder] job ${job?.id} failed:`, err.message);
});

export default worker;
