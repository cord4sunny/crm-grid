import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';
import { z } from 'zod';

const schema = z.object({
  emails: z.array(z.string().max(320)).min(1).max(1000),
});

// POST /api/teams/:teamId/leads/check-duplicates
// Returns the subset of provided emails that already exist globally in the leads collection.
export async function POST(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const body = await req.json();
    const { emails } = schema.parse(body);

    const normalized = Array.from(
      new Set(
        emails
          .map((e) => String(e || '').toLowerCase().trim())
          .filter(Boolean)
      )
    );

    if (normalized.length === 0) {
      return NextResponse.json({ existing: [] });
    }

    await connectDB();
    const rows = await Lead.find({ email: { $in: normalized } }).select('email').lean();
    const existing = Array.from(
      new Set(rows.map((r) => String(r.email || '').toLowerCase().trim()).filter(Boolean))
    );

    return NextResponse.json({ existing });
  } catch (err) {
    if (err.name === 'ZodError') {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Invalid emails payload', details: err.errors },
        { status: 400 }
      );
    }
    return handleApiError(err);
  }
}
