import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import Team from '@/models/Team';
import User from '@/models/User';
import EmailAccount from '@/models/EmailAccount';
import Activity from '@/models/Activity';
import mongoose from 'mongoose';

// GET /api/teams/:teamId/members/email-stats?page=1&limit=5&from=2026-01-01&to=2026-04-03
export async function GET(req, { params }) {
  try {
    const payload = verifyToken(req);
    const { teamId } = await params;
    assertTeamAccess(payload, teamId);

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '5', 10)));
    const from = searchParams.get('from') || null;
    const to = searchParams.get('to') || null;

    await connectDB();

    const team = await Team.findById(teamId).lean();
    if (!team) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Team not found', details: {} },
        { status: 404 }
      );
    }

    const totalMembers = team.members.length;
    const totalPages = Math.ceil(totalMembers / limit);
    const skip = (page - 1) * limit;
    const paginatedMembers = team.members.slice(skip, skip + limit);
    const memberUserIds = paginatedMembers.map((m) => m.userId);

    // Fetch users and email accounts in parallel
    const [users, emailAccounts] = await Promise.all([
      User.find({ _id: { $in: memberUserIds } })
        .select('firstName lastName email avatarUrl')
        .lean(),
      EmailAccount.find({ userId: { $in: memberUserIds } })
        .select('userId email sentEmailCount createdAt')
        .lean(),
    ]);

    const userMap = {};
    users.forEach((u) => {
      userMap[u._id.toString()] = u;
    });

    const emailAccountMap = {};
    emailAccounts.forEach((ea) => {
      emailAccountMap[ea.userId.toString()] = ea;
    });

    // Always get sent counts from Activity model (reliable for all orgs)
    const activityMatch = {
      teamId: new mongoose.Types.ObjectId(teamId),
      userId: { $in: memberUserIds.map((id) => new mongoose.Types.ObjectId(id)) },
      type: 'EMAIL_SENT',
    };

    // Build date filter: use date range if provided, otherwise use each member's connection date
    const dateFilter = {};
    if (from) dateFilter.$gte = new Date(from);
    if (to) {
      const toDate = new Date(to);
      toDate.setHours(23, 59, 59, 999);
      dateFilter.$lte = toDate;
    }

    // If no date filter, use connection date as the lower bound for each connected user
    if (!from && !to) {
      // Get earliest connection date as lower bound
      const connectedAccounts = Object.values(emailAccountMap).filter(Boolean);
      if (connectedAccounts.length > 0) {
        const earliest = connectedAccounts.reduce((min, ea) =>
          ea.createdAt < min ? ea.createdAt : min, connectedAccounts[0].createdAt
        );
        dateFilter.$gte = new Date(earliest);
      }
    }

    if (Object.keys(dateFilter).length > 0) {
      activityMatch.createdAt = dateFilter;
    }

    const sentAgg = await Activity.aggregate([
      { $match: activityMatch },
      { $group: { _id: '$userId', count: { $sum: 1 } } },
    ]);

    const sentCountMap = {};
    sentAgg.forEach((item) => {
      sentCountMap[item._id.toString()] = item.count;
    });

    const members = paginatedMembers.map((m) => {
      const uid = m.userId.toString();
      const user = userMap[uid] || null;
      const emailAccount = emailAccountMap[uid] || null;

      return {
        userId: m.userId,
        role: m.role,
        user,
        gmailConnected: !!emailAccount,
        connectedEmail: emailAccount?.email || null,
        connectedAt: emailAccount?.createdAt || null,
        sentEmailCount: sentCountMap[uid] || 0,
      };
    });

    const result = {
      members,
      pagination: {
        page,
        limit,
        totalMembers,
        totalPages,
      },
    };

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
