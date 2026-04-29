import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { cacheInvalidate } from '@/lib/cache';
import { handleApiError, throwNotFound } from '@/lib/errors';
import connectDB from '@/lib/db';
import OnboardingItem from '@/models/OnboardingItem';
import { z } from 'zod';

// PATCH /api/teams/:teamId/leads/:leadId/onboarding/:itemId
const updateItemSchema = z.object({
  text: z.string().min(1).max(500).optional(),
  completed: z.boolean().optional(),
  day: z.number().min(0).optional(),
});

export async function PATCH(req, { params }) {
  try {
    const { teamId, leadId, itemId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const body = await req.json();
    const data = updateItemSchema.parse(body);

    await connectDB();

    const item = await OnboardingItem.findOneAndUpdate(
      { _id: itemId, teamId, leadId },
      { $set: data },
      { new: true }
    ).lean();

    if (!item) throwNotFound('Onboarding item not found');

    await cacheInvalidate(`onboarding:${teamId}:${leadId}*`);

    return NextResponse.json(item);
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid item data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}

// DELETE /api/teams/:teamId/leads/:leadId/onboarding/:itemId
export async function DELETE(req, { params }) {
  try {
    const { teamId, leadId, itemId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const item = await OnboardingItem.findOneAndDelete({ _id: itemId, teamId, leadId });
    if (!item) throwNotFound('Onboarding item not found');

    await cacheInvalidate(`onboarding:${teamId}:${leadId}*`);

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
