import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { getTeamRole, getLeadAccessScope } from '@/lib/rbac';
import connectDB from '@/lib/db';
import Lead from '@/models/Lead';

// GET /api/teams/:teamId/leads/search — MongoDB text search, no cache
export async function GET(req, { params }) {
  try {
    const { teamId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const { searchParams } = new URL(req.url);
    const q = searchParams.get('q') || '';
    const limit = Math.min(parseInt(searchParams.get('limit') || '20', 10), 50);

    if (!q || q.length < 2) {
      return NextResponse.json({ leads: [] });
    }

    await connectDB();

    const teamRole = await getTeamRole(teamId, payload.sub);
    const access = await getLeadAccessScope(teamId, payload.sub, teamRole);

    const filter = { teamId, $text: { $search: q } };
    if (!access.allowAll) Object.assign(filter, access.scope);

    const leads = await Lead.find(filter, { score: { $meta: 'textScore' } })
      .sort({ score: { $meta: 'textScore' } })
      .limit(limit)
      .lean();

    return NextResponse.json({ leads });
  } catch (err) {
    return handleApiError(err);
  }
}
