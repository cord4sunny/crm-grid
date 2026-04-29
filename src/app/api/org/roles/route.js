import { NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import connectDB from '@/lib/db';
import User from '@/models/User';
import CustomRole from '@/models/CustomRole';
import { z } from 'zod';

const createRoleSchema = z.object({
  name: z.string().trim().min(1, 'Role name is required').max(50, 'Role name must be 50 characters or less'),
});

// GET /api/org/roles — fetch all custom roles for the org
export async function GET(req) {
  try {
    const payload = verifyToken(req);
    await connectDB();

    const user = await User.findById(payload.sub).lean();
    const orgId = user.organizationId;

    const roles = await CustomRole.find({ organizationId: orgId }).sort({ createdAt: 1 }).lean();

    return NextResponse.json({
      roles: roles.map((r) => ({
        id: r._id,
        name: r.name,
        createdAt: r.createdAt,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

// POST /api/org/roles — create a new custom role (admin only)
export async function POST(req) {
  try {
    const payload = verifyToken(req);

    if (payload.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only admins can create custom roles' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { name } = createRoleSchema.parse(body);

    await connectDB();

    const user = await User.findById(payload.sub).lean();
    const orgId = user.organizationId;

    // Check for duplicate
    const existing = await CustomRole.findOne({
      organizationId: orgId,
      name: { $regex: new RegExp(`^${name}$`, 'i') },
    }).lean();

    if (existing) {
      return NextResponse.json(
        { error: 'CONFLICT', message: `A role named "${name}" already exists` },
        { status: 409 }
      );
    }

    const role = await CustomRole.create({ organizationId: orgId, name });

    return NextResponse.json(
      { id: role._id, name: role.name, createdAt: role.createdAt },
      { status: 201 }
    );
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

// DELETE /api/org/roles — delete a custom role (admin only)
export async function DELETE(req) {
  try {
    const payload = verifyToken(req);

    if (payload.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only admins can delete custom roles' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { roleId } = body;

    if (!roleId) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'roleId is required' },
        { status: 400 }
      );
    }

    await connectDB();

    const user = await User.findById(payload.sub).lean();
    const orgId = user.organizationId;

    const deleted = await CustomRole.findOneAndDelete({ _id: roleId, organizationId: orgId });

    if (!deleted) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Custom role not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ message: 'Role deleted successfully' });
  } catch (err) {
    return handleApiError(err);
  }
}
