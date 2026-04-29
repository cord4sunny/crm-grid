import { NextResponse } from 'next/server';
import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { bulkImportQueue, emailSyncQueue, dashboardRefreshQueue } from '@/lib/queue';

const QUEUES = {
  'bulk-import': bulkImportQueue,
  'email-sync': emailSyncQueue,
  'dashboard-refresh': dashboardRefreshQueue,
};

// GET /api/teams/:teamId/jobs/:jobId?queue=email-sync
export async function GET(req, { params }) {
  try {
    const { teamId, jobId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const { searchParams } = new URL(req.url);
    const queueName = searchParams.get('queue') || 'bulk-import';

    const queue = QUEUES[queueName];
    if (!queue) {
      return NextResponse.json({ error: 'NOT_FOUND', message: 'Unknown queue' }, { status: 404 });
    }

    const job = await queue.getJob(jobId);
    if (!job) {
      return NextResponse.json({ error: 'NOT_FOUND', message: 'Job not found' }, { status: 404 });
    }

    const state = await job.getState();

    return NextResponse.json({
      jobId: job.id,
      status: state,
      progress: job.progress,
      result: job.returnvalue,
      failedReason: job.failedReason,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
