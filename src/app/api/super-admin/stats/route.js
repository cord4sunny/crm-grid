import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { verifySuperAdmin } from '@/lib/superAdmin';
import { handleApiError } from '@/lib/errors';
import Organization from '@/models/Organization';
import User from '@/models/User';

export async function GET(req) {
  try {
    await verifySuperAdmin(req);
    await connectDB();

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);

    const [
      totalOrganizations,
      totalUsers,
      newOrgsThisMonth,
      newUsersThisWeek,
      recentOrgs,
      monthlyGrowth,
    ] = await Promise.all([
      Organization.countDocuments(),
      User.countDocuments(),
      Organization.countDocuments({ createdAt: { $gte: startOfMonth } }),
      User.countDocuments({ createdAt: { $gte: startOfWeek } }),
      Organization.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .lean()
        .then(async (orgs) => {
          const orgIds = orgs.map((o) => o._id);
          const counts = await User.aggregate([
            { $match: { organizationId: { $in: orgIds } } },
            { $group: { _id: '$organizationId', count: { $sum: 1 } } },
          ]);
          const countMap = {};
          counts.forEach((c) => { countMap[c._id.toString()] = c.count; });
          return orgs.map((o) => ({
            id: o._id.toString(),
            name: o.name,
            memberCount: countMap[o._id.toString()] || 0,
            createdAt: o.createdAt,
          }));
        }),
      // Monthly org creation for last 6 months
      Organization.aggregate([
        {
          $match: {
            createdAt: {
              $gte: new Date(now.getFullYear(), now.getMonth() - 5, 1),
            },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: '$createdAt' },
              month: { $month: '$createdAt' },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
    ]);

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const growthData = monthlyGrowth.map((m) => ({
      month: months[m._id.month - 1],
      count: m.count,
    }));

    return NextResponse.json({
      totalOrganizations,
      totalUsers,
      newOrgsThisMonth,
      newUsersThisWeek,
      recentOrgs,
      growthData,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
