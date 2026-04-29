export async function register() {
  // Only start workers on the server (not during build or in edge runtime)
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./workers/bulk-import.worker.js');
    await import('./workers/dashboard-refresh.worker.js');
    await import('./workers/email-send.worker.js');
    await import('./workers/email-sync.worker.js');
    await import('./workers/follow-up-reminder.worker.js');

    const { followUpReminderQueue } = await import('./lib/queue.js');
    await followUpReminderQueue.upsertJobScheduler(
      'follow-up-reminder-scan',
      { every: 5 * 60 * 1000 },
      { name: 'scan', opts: { removeOnComplete: 100, removeOnFail: 50 } }
    );

    console.log('[instrumentation] All BullMQ workers started');
  }
}
