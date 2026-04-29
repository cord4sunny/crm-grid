import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { cacheInvalidate } from '@/lib/cache';
import { handleApiError } from '@/lib/errors';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import Activity from '@/models/Activity';
import Pipeline from '@/models/Pipeline';
import Team from '@/models/Team';
import { z } from 'zod';

const bulkDeleteSchema = z.object({
  leadIds: z.array(z.string()).min(1).max(500),
});

// POST /api/teams/:teamId/leads/bulk-delete — Admin/Manager only
export async function POST(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();

    const team = await Team.findById(teamId).lean();
    const member = team?.members?.find(m => m.userId.toString() === payload.sub);
    const role = member?.role || 'SALES_REP';
    if (role !== 'ADMIN' && role !== 'MANAGER') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only admins and managers can bulk delete leads' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { leadIds } = bulkDeleteSchema.parse(body);

    const result = await Lead.deleteMany({ _id: { $in: leadIds }, teamId });

    // Remove from pipeline stages
    await Pipeline.updateMany(
      { teamId },
      { $pull: { 'stages.$[].leads': { leadId: { $in: leadIds } } } }
    );

    // Log activity
    await Activity.create({
      teamId,
      userId: payload.sub,
      type: 'LEAD_DELETED',
      description: `Bulk deleted ${result.deletedCount} lead(s)`,
      metadata: { leadIds, deletedCount: result.deletedCount },
    });

    // Invalidate caches
    await cacheInvalidate(`leads:${teamId}*`);
    await cacheInvalidate(`pipelines:${teamId}*`);
    await cacheInvalidate(`dashboard:${teamId}*`);
    for (const id of leadIds) {
      await cacheInvalidate(`lead:${teamId}:${id}`);
    }

    return NextResponse.json({ deletedCount: result.deletedCount });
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
