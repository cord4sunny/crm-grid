'use client';

import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export function useJobStatus(teamId, jobId, queue = 'bulk-import') {
  return useQuery({
    queryKey: ['job', jobId],
    queryFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/jobs/${jobId}?queue=${queue}`);
      if (!res.ok) throw new Error('Failed to fetch job status');
      return res.json();
    },
    enabled: !!teamId && !!jobId,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (data?.status === 'completed' || data?.status === 'failed') return false;
      return 2000;
    },
  });
}
