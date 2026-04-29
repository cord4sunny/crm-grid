import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyToken } from '@/lib/auth';
import { connectDB } from '@/lib/db';
import { handleApiError } from '@/lib/errors';
import User from '@/models/User';
import Team from '@/models/Team';

const addMemberSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  email: z.string().email('Invalid email').toLowerCase().trim(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.string().min(1).max(50).default('SALES_REP'),
});

// GET /api/org/members — list members of the org (paginated)
export async function GET(req) {
  try {
    const payload = verifyToken(req);
    await connectDB();

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '10', 10)));
    const skip = (page - 1) * limit;

    const query = { organizationId: payload.orgId };
    const [members, total] = await Promise.all([
      User.find(query)
        .select('-passwordHash -passwordResetToken -passwordResetExpiresAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(query),
    ]);

    return NextResponse.json({
      members: members.map((m) => ({
        id: m._id,
        firstName: m.firstName,
        lastName: m.lastName,
        email: m.email,
        role: m.role,
        avatarUrl: m.avatarUrl || null,
        createdAt: m.createdAt,
      })),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

// POST /api/org/members — directly add a member to the org
export async function POST(req) {
  try {
    const payload = verifyToken(req);

    if (payload.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only admins can add members' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const data = addMemberSchema.parse(body);

    await connectDB();

    const existingInOrg = await User.findOne({ email: data.email, organizationId: payload.orgId }).lean();
    if (existingInOrg) {
      return NextResponse.json(
        { error: 'CONFLICT', message: 'A member with this email already exists in your organization' },
        { status: 409 }
      );
    }

    const existingGlobal = await User.findOne({ email: data.email }).lean();
    if (existingGlobal) {
      return NextResponse.json(
        { error: 'CONFLICT', message: 'A user with this email already exists' },
        { status: 409 }
      );
    }

    const user = await User.create({
      organizationId: payload.orgId,
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      passwordHash: data.password,
      role: data.role,
    });

    // Add to first team in the org
    const team = await Team.findOne({ organizationId: payload.orgId });
    if (team) {
      team.members.push({ userId: user._id, role: data.role, joinedAt: new Date() });
      await team.save();
    }

    return NextResponse.json({
      id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    }, { status: 201 });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Validation failed', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
