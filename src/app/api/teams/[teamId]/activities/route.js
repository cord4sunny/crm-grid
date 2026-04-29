import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { cacheGet, cacheSet } from '@/lib/cache';
import { handleApiError } from '@/lib/errors';
import { getTeamRole, getLeadAccessScope } from '@/lib/rbac';
import connectDB from '@/lib/db';
import Activity from '@/models/Activity';
import User from '@/models/User';
import Lead from '@/models/Lead';

// GET /api/teams/:teamId/activities — supports both cursor and page-based pagination, populated, cached 60s
export async function GET(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const { searchParams } = new URL(req.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '20', 10), 50);
    const cursor = searchParams.get('cursor') || null;
    const page = parseInt(searchParams.get('page') || '0', 10);
    const fromDate = searchParams.get('from') || null;
    const toDate = searchParams.get('to') || null;
    const userId = searchParams.get('userId') || null;
    const projectId = searchParams.get('projectId') || null;

    await connectDB();
    const teamRole = await getTeamRole(teamId, payload.sub);
    const access = await getLeadAccessScope(teamId, payload.sub, teamRole);

    const scopeKey = access.allowAll ? 'all' : `u${payload.sub}`;
    const cacheKey = `activities:${teamId}:${scopeKey}:${projectId || 'all'}:${cursor || 'start'}:p${page}:${limit}:${fromDate || ''}:${toDate || ''}:${userId || ''}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return NextResponse.json(cached);

    const filter = { teamId };
    if (cursor) filter._id = { $lt: cursor };
    if (userId) filter.userId = userId;
    if (projectId) {
      const projectLeadFilter = { teamId, projectId };
      if (!access.allowAll) Object.assign(projectLeadFilter, access.scope);
      const projectLeads = await Lead.find(projectLeadFilter).select('_id').lean();
      filter.leadId = { $in: projectLeads.map((l) => l._id) };
    } else if (!access.allowAll) {
      // Restrict activities to leads the user can see
      const visibleLeads = await Lead.find({ teamId, ...access.scope }).select('_id').lean();
      filter.leadId = { $in: visibleLeads.map((l) => l._id) };
    }
    if (fromDate || toDate) {
      filter.createdAt = {};
      if (fromDate) filter.createdAt.$gte = new Date(fromDate);
      if (toDate) {
        const end = new Date(toDate);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    // If page param is provided (page >= 1), use offset-based pagination
    const usePagination = page >= 1;
    const skip = usePagination ? (page - 1) * limit : 0;

    const [activities, total] = await Promise.all([
      Activity.find(filter)
        .sort({ _id: -1 })
        .skip(skip)
        .limit(usePagination ? limit : limit + 1)
        .lean(),
      usePagination ? Activity.countDocuments(filter) : null,
    ]);

    const hasMore = usePagination ? (skip + activities.length < total) : activities.length > limit;
    if (!usePagination && hasMore) activities.pop();

    // Populate user and lead data
    const userIds = [...new Set(activities.map(a => a.userId?.toString()).filter(Boolean))];
    const leadIds = [...new Set(activities.map(a => a.leadId?.toString()).filter(Boolean))];

    const [users, leads] = await Promise.all([
      userIds.length > 0 ? User.find({ _id: { $in: userIds } }).select('firstName lastName avatarUrl').lean() : [],
      leadIds.length > 0 ? Lead.find({ _id: { $in: leadIds } }).select('title').lean() : [],
    ]);

    const userMap = Object.fromEntries(users.map(u => [u._id.toString(), u]));
    const leadMap = Object.fromEntries(leads.map(l => [l._id.toString(), l]));

    const populated = activities.map(a => ({
      ...a,
      user: userMap[a.userId?.toString()] || null,
      lead: leadMap[a.leadId?.toString()] || null,
    }));

    const nextCursor = !usePagination && hasMore && populated.length > 0 ? populated[populated.length - 1]._id : null;
    const result = {
      activities: populated,
      nextCursor,
      hasMore,
      ...(usePagination && { total, page, totalPages: Math.ceil(total / limit) }),
    };

    await cacheSet(cacheKey, 60, result);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
