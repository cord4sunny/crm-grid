import { NextResponse } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/db';
import { verifyToken } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import User from '@/models/User';

const preferencesSchema = z.object({
  emailNotifications: z.boolean().optional(),
  dailySummary: z.boolean().optional(),
  followUpReminderSoundMuted: z.boolean().optional(),
});

export async function PATCH(req) {
  try {
    const payload = verifyToken(req);
    const body = await req.json();
    const data = preferencesSchema.parse(body);

    await connectDB();
    const user = await User.findByIdAndUpdate(payload.sub, data, { new: true }).lean();

    return NextResponse.json({
      emailNotifications: user.emailNotifications,
      dailySummary: user.dailySummary,
      followUpReminderSoundMuted: user.followUpReminderSoundMuted,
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
