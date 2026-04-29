import { Worker } from 'bullmq';
import mongoose from 'mongoose';
import Lead from '../models/Lead.js';
import Activity from '../models/Activity.js';
import KeyContact from '../models/KeyContact.js';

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
    await mongoose.connect(MONGODB_URI, { maxPoolSize: 10 });
  }
}

const worker = new Worker(
  'bulk-import',
  async (job) => {
    const { teamId, userId, leads, projectId } = job.data;
    await connectDB();

    const total = leads.length;
    let imported = 0;
    let failed = 0;
    let skippedDuplicates = 0;
    const skippedEmails = [];
    const errors = [];
    const BATCH_SIZE = 500;

    // Dedupe within the incoming payload: keep first occurrence of each email
    const seenInPayload = new Set();
    const dedupedLeads = [];
    for (const lead of leads) {
      const normalized = String(lead.email || '').toLowerCase().trim();
      if (!normalized) { dedupedLeads.push(lead); continue; }
      if (seenInPayload.has(normalized)) {
        skippedDuplicates += 1;
        if (skippedEmails.length < 50) skippedEmails.push(normalized);
        continue;
      }
      seenInPayload.add(normalized);
      dedupedLeads.push({ ...lead, email: normalized });
    }

    const dedupedTotal = dedupedLeads.length;

    for (let i = 0; i < dedupedTotal; i += BATCH_SIZE) {
      const batch = dedupedLeads.slice(i, i + BATCH_SIZE);

      // Find which emails in this batch already exist globally
      const batchEmails = batch.map((l) => l.email).filter(Boolean);
      const existing = batchEmails.length
        ? await Lead.find({ email: { $in: batchEmails } }).select('email').lean()
        : [];
      const existingSet = new Set(existing.map((e) => String(e.email || '').toLowerCase().trim()));

      const insertable = [];
      for (const lead of batch) {
        if (lead.email && existingSet.has(lead.email)) {
          skippedDuplicates += 1;
          if (skippedEmails.length < 50) skippedEmails.push(lead.email);
          continue;
        }
        insertable.push(lead);
      }

      if (insertable.length === 0) {
        await job.updateProgress(Math.round(((i + batch.length) / dedupedTotal) * 100));
        continue;
      }

      const docs = insertable.map((lead) => ({
        teamId,
        ownerId: userId,
        createdBy: userId,
        projectId: projectId || undefined,
        title: lead.title || 'Untitled Lead',
        email: lead.email || undefined,
        phone: lead.phone || undefined,
        website: lead.website || undefined,
        value: lead.value || undefined,
        source: lead.source || 'Bulk imported',
        nextActivity: lead.nextActivity || undefined,
        labels: lead.labels || [],
      }));

      try {
        const result = await Lead.insertMany(docs, { ordered: false });
        imported += result.length;

        // Seed key contacts from each lead's email
        const contacts = result
          .filter((lead) => lead.email)
          .map((lead) => ({
            leadId: lead._id,
            teamId,
            name: '',
            email: String(lead.email).toLowerCase().trim(),
            phone: lead.phone || '',
          }));
        if (contacts.length > 0) {
          await KeyContact.insertMany(contacts, { ordered: false }).catch(() => {});
        }

        // Log activities for each imported lead
        const activities = result.map((lead) => ({
          teamId,
          userId,
          leadId: lead._id,
          type: 'LEAD_CREATED',
          description: `Bulk imported lead "${lead.title}"`,
          metadata: { source: 'bulk-import', jobId: job.id },
        }));
        await Activity.insertMany(activities, { ordered: false });
      } catch (err) {
        // Handle partial insert (some docs may have succeeded)
        if (err.insertedDocs) {
          imported += err.insertedDocs.length;
        }
        failed += insertable.length - (err.insertedDocs?.length || 0);
        errors.push(err.message);
      }

      await job.updateProgress(Math.round(((i + batch.length) / dedupedTotal) * 100));
    }

    // Invalidate leads cache and trigger dashboard refresh
    const redis = (await import('../lib/redis.js')).default;
    // SCAN-based invalidation
    let cursor = '0';
    do {
      const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', `leads:${teamId}:*`, 'COUNT', 100);
      cursor = nextCursor;
      if (keys.length > 0) await redis.del(...keys);
    } while (cursor !== '0');

    // Trigger dashboard refresh
    const { dashboardRefreshQueue } = await import('../lib/queue.js');
    await dashboardRefreshQueue.add('dashboard-refresh', { teamId });

    return {
      imported,
      failed,
      skippedDuplicates,
      total,
      skippedEmails: skippedEmails.slice(0, 50),
      errors: errors.slice(0, 10),
    };
  },
  { connection, concurrency: 2 }
);

worker.on('completed', (job) => {
  console.log(`Bulk import job ${job.id} completed:`, job.returnvalue);
});

worker.on('failed', (job, err) => {
  console.error(`Bulk import job ${job?.id} failed:`, err.message);
});

export default worker;
