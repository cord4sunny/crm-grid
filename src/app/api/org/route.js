import { NextResponse } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/db';
import { verifyToken } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import Organization from '@/models/Organization';

const updateSchema = z.object({
  name: z.string().trim().min(1).max(255),
});

export async function GET(req) {
  try {
    const payload = verifyToken(req);
    await connectDB();
    const org = await Organization.findById(payload.orgId).lean();
    if (!org) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Organization not found', details: {} },
        { status: 404 }
      );
    }
    return NextResponse.json({
      id: org._id,
      name: org.name,
      setupCompleted: org.setupCompleted ?? true,
      createdAt: org.createdAt,
      updatedAt: org.updatedAt,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req) {
  try {
    const payload = verifyToken(req);

    if (payload.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only admins can update organization', details: {} },
        { status: 403 }
      );
    }

    const body = await req.json();
    const data = updateSchema.parse(body);

    await connectDB();
    const org = await Organization.findByIdAndUpdate(
      payload.orgId,
      { name: data.name },
      { new: true }
    ).lean();

    return NextResponse.json({
      id: org._id,
      name: org.name,
      createdAt: org.createdAt,
      updatedAt: org.updatedAt,
    });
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
