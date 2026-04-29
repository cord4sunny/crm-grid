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
    await mongoose.connect(MONGODB_URI, { maxPoolSize: 10 });
  }
}

// Source colors matching ZIP design
const SOURCE_COLORS = {
  'Direct': '#6366f1',
  'Manually created': '#6366f1',
  'Social': '#10b981',
  'LinkedIn': '#10b981',
  'Email': '#f59e0b',
  'Website Form': '#f59e0b',
  'Ads': '#ef4444',
  'Referral': '#8b5cf6',
  'Bulk imported': '#06b6d4',
};

function getSourceColor(source) {
  return SOURCE_COLORS[source] || '#94a3b8';
}

const worker = new Worker(
  'dashboard-refresh',
  async (job) => {
    const { teamId } = job.data;
    await connectDB();

    const Lead = (await import('../models/Lead.js')).default;
    const Pipeline = (await import('../models/Pipeline.js')).default;
    const DashboardSnapshot = (await import('../models/DashboardSnapshot.js')).default;

    const teamOid = new mongoose.Types.ObjectId(teamId);
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfPrevMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

    // Total leads
    const totalLeads = await Lead.countDocuments({ teamId: teamOid });

    // Previous month total leads (for change calc)
    const prevMonthLeads = await Lead.countDocuments({
      teamId: teamOid,
      createdAt: { $lte: endOfPrevMonth },
    });

    // Canonical active deals = leads with status 'open'. Dedup-safe, pipeline-agnostic.
    const activeDeals = await Lead.countDocuments({ teamId: teamOid, status: 'open' });

    // Active deals at end of previous month for trend.
    const prevMonthActiveDeals = await Lead.countDocuments({
      teamId: teamOid,
      createdAt: { $lte: endOfPrevMonth },
      $or: [
        { status: 'open' },
        { wonAt: { $gt: endOfPrevMonth } },
        { lostAt: { $gt: endOfPrevMonth } },
      ],
    });

    // Pipeline data (for stage distribution only)
    const pipelines = await Pipeline.find({ teamId: teamOid }).lean();

    let pipelineValue = 0;
    let wonDeals = 0;
    const stageCountMap = {};
    const pipelineLeadIds = new Set();
    const closedLeadIds = [];

    for (const pipeline of pipelines) {
      for (const stage of pipeline.stages || []) {
        const stageName = stage.name;
        const leadsInStage = stage.leads || [];
        stageCountMap[stageName] = (stageCountMap[stageName] || 0) + leadsInStage.length;

        for (const entry of leadsInStage) {
          pipelineLeadIds.add(entry.leadId.toString());

          if (stageName.toLowerCase() === 'closed') {
            closedLeadIds.push(entry.leadId);
          }
        }
      }
    }

    // Get values for pipeline leads
    if (pipelineLeadIds.size > 0) {
      const pipelineLeads = await Lead.find({
        _id: { $in: Array.from(pipelineLeadIds) },
      }).select('value').lean();

      pipelineValue = pipelineLeads.reduce((sum, l) => sum + (l.value || 0), 0);
    }

    // Won deals this month
    if (closedLeadIds.length > 0) {
      // Count closed leads that were moved this month (approximate via pipeline existence)
      wonDeals = closedLeadIds.length;
    }

    // Lead sources (top 4)
    const sourceAgg = await Lead.aggregate([
      { $match: { teamId: teamOid } },
      { $group: { _id: '$source', value: { $sum: 1 } } },
      { $sort: { value: -1 } },
      { $limit: 4 },
    ]);
    const leadSources = sourceAgg.map(s => ({
      name: s._id || 'Unknown',
      value: s.value,
      color: getSourceColor(s._id),
    }));

    // Pipeline stages
    const pipelineStages = Object.entries(stageCountMap).map(([name, value]) => ({
      name,
      value,
    }));

    // Revenue by month (last 6 months)
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const revenueAgg = await Lead.aggregate([
      { $match: { teamId: teamOid, createdAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          value: { $sum: { $ifNull: ['$value', 0] } },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const revenueByMonth = revenueAgg.map(r => ({
      month: monthNames[r._id.month - 1],
      value: r.value,
    }));

    // Fill missing months with 0
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthName = monthNames[d.getMonth()];
      if (!revenueByMonth.find(r => r.month === monthName)) {
        revenueByMonth.push({ month: monthName, value: 0 });
      }
    }
    revenueByMonth.sort((a, b) => {
      const aIdx = monthNames.indexOf(a.month);
      const bIdx = monthNames.indexOf(b.month);
      return aIdx - bIdx;
    });

    // Changes vs previous month
    const pctChange = (curr, prev) => {
      if (!prev) return curr > 0 ? '+100.0%' : '+0.0%';
      const delta = ((curr - prev) / prev) * 100;
      return `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}%`;
    };

    const changes = {
      totalLeads: pctChange(totalLeads, prevMonthLeads),
      totalLeadsTrend: totalLeads >= prevMonthLeads ? 'up' : 'down',
      activeDeals: pctChange(activeDeals, prevMonthActiveDeals),
      activeDealsTrend: activeDeals >= prevMonthActiveDeals ? 'up' : 'down',
      pipelineValue: '+0%',
      pipelineValueTrend: 'up',
      wonDeals: '+0%',
      wonDealsTrend: 'up',
    };

    const snapshot = {
      totalLeads,
      activeDeals,
      pipelineValue,
      wonDeals,
      revenueByMonth,
      leadSources,
      pipelineStages,
      changes,
      computedAt: now,
    };

    // Upsert snapshot
    await DashboardSnapshot.findOneAndUpdate(
      { teamId: teamOid },
      snapshot,
      { upsert: true, new: true }
    );

    // Cache in Redis
    const redis = (await import('../lib/redis.js')).default;
    await redis.setex(`dashboard:${teamId}`, 300, JSON.stringify(snapshot));

    return snapshot;
  },
  { connection, concurrency: 2 }
);

worker.on('completed', (job) => {
  console.log(`Dashboard refresh job ${job.id} completed for team ${job.data.teamId}`);
});

worker.on('failed', (job, err) => {
  console.error(`Dashboard refresh job ${job?.id} failed:`, err.message);
});

export default worker;
