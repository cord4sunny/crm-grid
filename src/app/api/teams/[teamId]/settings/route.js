import { NextResponse } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/db';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { cacheGet, cacheSet, cacheInvalidate } from '@/lib/cache';
import Team from '@/models/Team';
import Pipeline from '@/models/Pipeline';

const followUpReminderSchema = z.object({
  enabled: z.boolean(),
  beforeGapMinutes: z.number().int().min(0).max(1440),
  afterGapMinutes: z.number().int().min(0).max(1440),
  intervalMinutes: z.number().int().min(1).max(240),
});

const settingsSchema = z.object({
  autoAddToPipeline: z.boolean(),
  defaultPipelineId: z.string().nullable().optional(),
  followUpReminder: followUpReminderSchema.optional(),
});

export async function GET(req, { params }) {
  try {
    const payload = verifyToken(req);
    const { teamId } = await params;
    assertTeamAccess(payload, teamId);

    const cacheKey = `team:settings:${teamId}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return NextResponse.json(cached);

    await connectDB();
    const team = await Team.findById(teamId).select('settings').lean();
    if (!team) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Team not found', details: {} },
        { status: 404 }
      );
    }

    await cacheSet(cacheKey, 300, team.settings);
    return NextResponse.json(team.settings);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req, { params }) {
  try {
    const payload = verifyToken(req);
    const { teamId } = await params;
    assertTeamAccess(payload, teamId);

    await connectDB();
    const team = await Team.findById(teamId).lean();
    if (!team) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Team not found', details: {} },
        { status: 404 }
      );
    }

    const member = team.members.find((m) => m.userId.toString() === payload.sub);
    if (!member || !['ADMIN', 'MANAGER'].includes(member.role)) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Only ADMIN or MANAGER can update settings', details: {} },
        { status: 403 }
      );
    }

    const body = await req.json();
    const data = settingsSchema.parse(body);

    // Validate defaultPipelineId belongs to this team
    if (data.defaultPipelineId) {
      const pipelineExists = await Pipeline.exists({ _id: data.defaultPipelineId, teamId });
      if (!pipelineExists) {
        return NextResponse.json(
          { error: 'VALIDATION_ERROR', message: 'Selected pipeline does not belong to this team', details: {} },
          { status: 400 }
        );
      }
    }

    const existingFollowUp = team.settings?.followUpReminder || {};
    const settingsToSave = {
      autoAddToPipeline: data.autoAddToPipeline,
      defaultPipelineId: data.defaultPipelineId || null,
      followUpReminder: {
        enabled: data.followUpReminder?.enabled ?? existingFollowUp.enabled ?? true,
        beforeGapMinutes: data.followUpReminder?.beforeGapMinutes ?? existingFollowUp.beforeGapMinutes ?? 120,
        afterGapMinutes: data.followUpReminder?.afterGapMinutes ?? existingFollowUp.afterGapMinutes ?? 120,
        intervalMinutes: data.followUpReminder?.intervalMinutes ?? existingFollowUp.intervalMinutes ?? 15,
      },
    };

    const updated = await Team.findByIdAndUpdate(
      teamId,
      { $set: { settings: settingsToSave } },
      { new: true }
    )
      .select('settings updatedAt')
      .lean();

    await cacheInvalidate(`team:settings:${teamId}`);
    await cacheInvalidate(`team:${teamId}`);

    return NextResponse.json({ ...updated.settings, updatedAt: updated.updatedAt });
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
