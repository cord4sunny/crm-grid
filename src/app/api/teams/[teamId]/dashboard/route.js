import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { cacheGet, cacheSet } from '@/lib/cache';
import { handleApiError } from '@/lib/errors';
import { getTeamRole, getLeadAccessScope } from '@/lib/rbac';
import connectDB from '@/lib/db';
import DashboardSnapshot from '@/models/DashboardSnapshot';
import Lead from '@/models/Lead';
import Pipeline from '@/models/Pipeline';
import mongoose from 'mongoose';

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

async function computeDashboard(teamId, projectId, accessScope) {
  const teamOid = new mongoose.Types.ObjectId(teamId);
  const now = new Date();
  const startOfPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const endOfPrevMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

  const leadFilter = { teamId: teamOid };
  const pipelineFilter = { teamId: teamOid };
  if (projectId) {
    const projectOid = new mongoose.Types.ObjectId(projectId);
    leadFilter.projectId = projectOid;
    // Include both project-specific pipelines AND team-wide pipelines (no projectId)
    pipelineFilter.$or = [
      { projectId: projectOid },
      { projectId: { $exists: false } },
      { projectId: null },
    ];
  }
  if (accessScope) Object.assign(leadFilter, accessScope);

  const totalLeads = await Lead.countDocuments(leadFilter);

  const prevMonthLeads = await Lead.countDocuments({
    ...leadFilter,
    createdAt: { $lte: endOfPrevMonth },
  });

  // Canonical active deals = leads with status 'open'. Pipeline membership is
  // not required — any open lead is an active deal, and a lead in multiple
  // pipelines must only count once.
  const activeDeals = await Lead.countDocuments({ ...leadFilter, status: 'open' });

  // Active deals at end of previous month = existed by then AND not closed by then.
  const prevMonthActiveDeals = await Lead.countDocuments({
    ...leadFilter,
    createdAt: { $lte: endOfPrevMonth },
    $or: [
      { status: 'open' },
      { wonAt: { $gt: endOfPrevMonth } },
      { lostAt: { $gt: endOfPrevMonth } },
    ],
  });

  const pipelines = await Pipeline.find(pipelineFilter).lean();

  let pipelineValue = 0;
  const stageCountMap = {};
  const pipelineLeadIds = new Set();

  // Collect all lead IDs referenced in pipeline stages
  const allPipelineLeadIds = [];
  for (const pipeline of pipelines) {
    for (const stage of pipeline.stages || []) {
      for (const entry of stage.leads || []) {
        allPipelineLeadIds.push(entry.leadId);
      }
    }
  }

  // Fetch actual lead data to validate references and get status/value
  let leadMap = {};
  if (allPipelineLeadIds.length > 0) {
    const pipelineLeads = await Lead.find({
      ...leadFilter,
      _id: { $in: allPipelineLeadIds },
    }).select('value status').lean();
    leadMap = Object.fromEntries(pipelineLeads.map(l => [l._id.toString(), l]));
  }

  // Count only leads that actually exist (not deleted) for stage distribution.
  for (const pipeline of pipelines) {
    for (const stage of pipeline.stages || []) {
      const stageName = stage.name;
      if (!stageCountMap[stageName]) stageCountMap[stageName] = 0;

      for (const entry of stage.leads || []) {
        const leadIdStr = entry.leadId.toString();
        const lead = leadMap[leadIdStr];
        if (!lead) continue; // skip deleted/missing leads

        stageCountMap[stageName]++;
        pipelineLeadIds.add(leadIdStr);
      }
    }
  }

  pipelineValue = Object.values(leadMap)
    .filter(l => l.status === 'open' || l.status === 'won')
    .reduce((sum, l) => sum + (l.value || 0), 0);

  // Count all won leads (both in pipeline stages and not)
  const totalWonLeads = await Lead.countDocuments({ ...leadFilter, status: 'won' });
  const wonDeals = totalWonLeads;

  const sourceAgg = await Lead.aggregate([
    { $match: leadFilter },
    { $group: { _id: '$source', value: { $sum: 1 } } },
    { $sort: { value: -1 } },
    { $limit: 4 },
  ]);
  const leadSources = sourceAgg.map(s => ({
    name: s._id || 'Unknown',
    value: s.value,
    color: SOURCE_COLORS[s._id] || '#94a3b8',
  }));

  // Count leads not in any pipeline stage and add them to the first stage
  if (pipelines.length > 0) {
    const leadsNotInPipeline = await Lead.countDocuments({
      ...leadFilter,
      status: 'open',
      ...(pipelineLeadIds.size > 0
        ? { _id: { $nin: Array.from(pipelineLeadIds).map(id => new mongoose.Types.ObjectId(id)) } }
        : {}),
    });
    if (leadsNotInPipeline > 0) {
      // Find the first stage name across all pipelines
      const firstStageName = pipelines[0]?.stages?.[0]?.name;
      if (firstStageName) {
        stageCountMap[firstStageName] = (stageCountMap[firstStageName] || 0) + leadsNotInPipeline;
      }
    }

    // Count won leads not tracked via pipeline
    const wonLeadsNotInPipeline = await Lead.countDocuments({
      ...leadFilter,
      status: 'won',
      ...(pipelineLeadIds.size > 0
        ? { _id: { $nin: Array.from(pipelineLeadIds).map(id => new mongoose.Types.ObjectId(id)) } }
        : {}),
    });
    // Find a "Closed" stage or last stage to attribute won leads
    const closedStageName = Object.keys(stageCountMap).find(n => n.toLowerCase() === 'closed')
      || pipelines[0]?.stages?.[pipelines[0].stages.length - 1]?.name;
    if (wonLeadsNotInPipeline > 0 && closedStageName) {
      stageCountMap[closedStageName] = (stageCountMap[closedStageName] || 0) + wonLeadsNotInPipeline;
    }

    // Count lost leads
    const lostLeadsNotInPipeline = await Lead.countDocuments({
      ...leadFilter,
      status: 'lost',
      ...(pipelineLeadIds.size > 0
        ? { _id: { $nin: Array.from(pipelineLeadIds).map(id => new mongoose.Types.ObjectId(id)) } }
        : {}),
    });
    const lostStageName = Object.keys(stageCountMap).find(n => n.toLowerCase() === 'lost');
    if (lostLeadsNotInPipeline > 0 && lostStageName) {
      stageCountMap[lostStageName] = (stageCountMap[lostStageName] || 0) + lostLeadsNotInPipeline;
    }

    // Recalculate pipeline value including untracked leads
    const untrackedLeadValues = await Lead.aggregate([
      {
        $match: {
          ...leadFilter,
          status: { $in: ['open', 'won'] },
          ...(pipelineLeadIds.size > 0
            ? { _id: { $nin: Array.from(pipelineLeadIds).map(id => new mongoose.Types.ObjectId(id)) } }
            : {}),
        },
      },
      { $group: { _id: null, total: { $sum: { $ifNull: ['$value', 0] } } } },
    ]);
    pipelineValue += untrackedLeadValues[0]?.total || 0;
  }

  const pipelineStages = Object.entries(stageCountMap).map(([name, value]) => ({ name, value }));

  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const revenueAgg = await Lead.aggregate([
    { $match: { ...leadFilter, createdAt: { $gte: sixMonthsAgo } } },
    {
      $group: {
        _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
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

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthName = monthNames[d.getMonth()];
    if (!revenueByMonth.find(r => r.month === monthName)) {
      revenueByMonth.push({ month: monthName, value: 0 });
    }
  }
  revenueByMonth.sort((a, b) => monthNames.indexOf(a.month) - monthNames.indexOf(b.month));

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

  return { totalLeads, activeDeals, pipelineValue, wonDeals, revenueByMonth, leadSources, pipelineStages, changes, computedAt: now };
}

// GET /api/teams/:teamId/dashboard
export async function GET(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get('projectId') || null;

    await connectDB();
    const teamRole = await getTeamRole(teamId, payload.sub);
    const access = await getLeadAccessScope(teamId, payload.sub, teamRole);

    // Cache key must vary per-user for non-admins since they see a scoped dashboard
    const scopeKey = access.allowAll ? 'all' : `u${payload.sub}`;
    const cacheKey = projectId
      ? `dashboard:${teamId}:${scopeKey}:${projectId}`
      : `dashboard:${teamId}:${scopeKey}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return NextResponse.json(cached);

    const data = await computeDashboard(teamId, projectId, access.allowAll ? null : access.scope);

    // Only persist team-wide snapshot; per-user scoped results stay in Redis only
    if (access.allowAll) {
      await DashboardSnapshot.findOneAndUpdate(
        { teamId },
        data,
        { upsert: true, new: true }
      );
    }
    await cacheSet(cacheKey, 300, data);

    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
