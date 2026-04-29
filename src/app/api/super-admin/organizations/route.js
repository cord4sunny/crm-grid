import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { verifySuperAdmin } from '@/lib/superAdmin';
import { handleApiError, throwNotFound, throwValidation } from '@/lib/errors';
import Organization from '@/models/Organization';
import User from '@/models/User';
import Team from '@/models/Team';
import CustomRole from '@/models/CustomRole';
import Invite from '@/models/Invite';
import LeadEmailAccount from '@/models/LeadEmailAccount';
import Lead from '@/models/Lead';
import Activity from '@/models/Activity';
import Email from '@/models/Email';
import EmailAccount from '@/models/EmailAccount';
import KeyContact from '@/models/KeyContact';
import LeadDocument from '@/models/LeadDocument';
import LeadMilestone from '@/models/LeadMilestone';
import OnboardingItem from '@/models/OnboardingItem';
import DashboardSnapshot from '@/models/DashboardSnapshot';
import Pipeline from '@/models/Pipeline';
import Project from '@/models/Project';
import RefreshToken from '@/models/RefreshToken';

export async function GET(req) {
  try {
    await verifySuperAdmin(req);
    await connectDB();

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '10', 10)));
    const search = searchParams.get('search') || '';
    const sort = searchParams.get('sort') || 'createdAt';
    const order = searchParams.get('order') === 'asc' ? 1 : -1;

    const filter = search
      ? { name: { $regex: search, $options: 'i' } }
      : {};

    const [organizations, total] = await Promise.all([
      Organization.find(filter)
        .sort({ [sort]: order })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Organization.countDocuments(filter),
    ]);

    const orgIds = organizations.map((o) => o._id);
    const memberCounts = await User.aggregate([
      { $match: { organizationId: { $in: orgIds } } },
      { $group: { _id: '$organizationId', count: { $sum: 1 } } },
    ]);

    const countMap = {};
    memberCounts.forEach((mc) => {
      countMap[mc._id.toString()] = mc.count;
    });

    const data = organizations.map((org) => ({
      id: org._id.toString(),
      name: org.name,
      memberCount: countMap[org._id.toString()] || 0,
      createdAt: org.createdAt,
      updatedAt: org.updatedAt,
    }));

    return NextResponse.json({
      organizations: data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req) {
  try {
    await verifySuperAdmin(req);
    await connectDB();

    const { orgId } = await req.json();
    if (!orgId) throwValidation('Organization ID is required');

    const org = await Organization.findById(orgId);
    if (!org) throwNotFound('Organization not found');

    // Get all team IDs and user IDs for cascading deletes
    const teams = await Team.find({ organizationId: orgId }).select('_id').lean();
    const teamIds = teams.map((t) => t._id);

    const users = await User.find({ organizationId: orgId }).select('_id').lean();
    const userIds = users.map((u) => u._id);

    // Delete all team-dependent data
    if (teamIds.length > 0) {
      await Promise.all([
        Lead.deleteMany({ teamId: { $in: teamIds } }),
        Activity.deleteMany({ teamId: { $in: teamIds } }),
        Email.deleteMany({ teamId: { $in: teamIds } }),
        KeyContact.deleteMany({ teamId: { $in: teamIds } }),
        LeadDocument.deleteMany({ teamId: { $in: teamIds } }),
        LeadMilestone.deleteMany({ teamId: { $in: teamIds } }),
        OnboardingItem.deleteMany({ teamId: { $in: teamIds } }),
        DashboardSnapshot.deleteMany({ teamId: { $in: teamIds } }),
        Pipeline.deleteMany({ teamId: { $in: teamIds } }),
        Project.deleteMany({ teamId: { $in: teamIds } }),
      ]);
    }

    // Delete user-dependent data
    if (userIds.length > 0) {
      await Promise.all([
        EmailAccount.deleteMany({ userId: { $in: userIds } }),
        LeadEmailAccount.deleteMany({ userId: { $in: userIds } }),
        RefreshToken.deleteMany({ userId: { $in: userIds } }),
      ]);
    }

    // Delete organization-level data
    await Promise.all([
      Team.deleteMany({ organizationId: orgId }),
      User.deleteMany({ organizationId: orgId }),
      CustomRole.deleteMany({ organizationId: orgId }),
      Invite.deleteMany({ organizationId: orgId }),
    ]);

    // Delete the organization itself
    await Organization.findByIdAndDelete(orgId);

    return NextResponse.json({ message: 'Organization deleted successfully' });
  } catch (err) {
    return handleApiError(err);
  }
}
