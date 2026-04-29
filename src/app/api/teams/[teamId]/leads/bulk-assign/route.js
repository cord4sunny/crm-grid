import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { cacheInvalidate } from '@/lib/cache';
import { handleApiError } from '@/lib/errors';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import Activity from '@/models/Activity';
import Team from '@/models/Team';
import { z } from 'zod';

const bulkAssignSchema = z.object({
  leadIds: z.array(z.string()).min(1).max(500),
  ownerId: z.string().min(1),
});

// PATCH /api/teams/:teamId/leads/bulk-assign — Admin only
export async function PATCH(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    // Check if user is ADMIN in this team
    const team = await Team.findById(teamId).lean();
    const member = team?.members?.find(m => m.userId.toString() === payload.sub);
    if (!member || member.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only admins can assign leads' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { leadIds, ownerId } = bulkAssignSchema.parse(body);

    const result = await Lead.updateMany(
      { _id: { $in: leadIds }, teamId },
      { $set: { ownerId } }
    );

    // Log activity
    await Activity.create({
      teamId,
      userId: payload.sub,
      type: 'LEAD_UPDATED',
      description: `Bulk assigned ${result.modifiedCount} lead(s) to new owner`,
      metadata: { leadIds, ownerId, modifiedCount: result.modifiedCount },
    });

    // Invalidate caches
    await cacheInvalidate(`leads:${teamId}*`);
    await cacheInvalidate(`dashboard:${teamId}*`);
    for (const id of leadIds) {
      await cacheInvalidate(`lead:${teamId}:${id}`);
    }

    return NextResponse.json({ modifiedCount: result.modifiedCount });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid data', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
