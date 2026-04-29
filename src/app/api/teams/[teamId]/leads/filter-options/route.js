import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { cacheGet, cacheSet } from '@/lib/cache';
import { handleApiError } from '@/lib/errors';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';

// GET /api/teams/:teamId/leads/filter-options — returns distinct labels and sources
export async function GET(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get('projectId') || null;

    const cacheKey = `lead-filters:${teamId}:${projectId || 'all'}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return NextResponse.json(cached);

    await connectDB();

    const match = { teamId };
    if (projectId) match.projectId = projectId;

    const [labels, sources] = await Promise.all([
      Lead.distinct('labels', match),
      Lead.distinct('source', match),
    ]);

    const result = {
      labels: labels.filter(Boolean).sort(),
      sources: sources.filter(Boolean).sort(),
    };

    await cacheSet(cacheKey, 60, result);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
