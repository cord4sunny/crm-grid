import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { bulkImportQueue } from '@/lib/queue';

// GET /api/teams/:teamId/leads/bulk/:jobId — return job status
export async function GET(req, { params }) {
  try {
    const { teamId, jobId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const job = await bulkImportQueue.getJob(jobId);

    if (!job) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Job not found', details: {} },
        { status: 404 }
      );
    }

    const state = await job.getState();
    const progress = job.progress || 0;

    return NextResponse.json({
      jobId: job.id,
      status: state,
      progress,
      total: job.data?.leads?.length || 0,
      result: job.returnvalue || null,
      failedReason: job.failedReason || null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
