import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import Team from '@/models/Team';

const DEFAULTS = {
  enabled: true,
  beforeGapMinutes: 120,
  afterGapMinutes: 120,
  intervalMinutes: 15,
};

export async function GET(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    await connectDB();
    const team = await Team.findById(teamId).select('settings').lean();
    const fu = { ...DEFAULTS, ...(team?.settings?.followUpReminder || {}) };

    if (!fu.enabled) {
      return NextResponse.json({ reminders: [], settings: fu, now: new Date().toISOString() });
    }

    const now = new Date();
    const windowStart = new Date(now.getTime() - fu.afterGapMinutes * 60 * 1000);
    const windowEnd = new Date(now.getTime() + fu.beforeGapMinutes * 60 * 1000);

    // scheduledAt must be within [now - afterGap, now + beforeGap]
    // which means: scheduledAt + afterGap >= now AND scheduledAt - beforeGap <= now
    const leads = await Lead.find({
      teamId,
      ownerId: payload.sub,
      'followUp.status': 'pending',
      'followUp.scheduledAt': { $gte: windowStart, $lte: windowEnd },
    })
      .select('_id title followUp.scheduledAt followUp.snoozedUntil followUp.snoozeCount')
      .lean();

    const reminders = leads.map((l) => ({
      leadId: l._id.toString(),
      leadName: l.title,
      scheduledAt: l.followUp.scheduledAt,
      snoozedUntil: l.followUp.snoozedUntil || null,
      snoozeCount: l.followUp.snoozeCount || 0,
    }));

    return NextResponse.json({
      reminders,
      settings: fu,
      now: now.toISOString(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
