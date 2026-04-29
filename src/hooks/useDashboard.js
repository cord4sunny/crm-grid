'use client';

import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export function useDashboard(teamId, projectId = null) {
  return useQuery({
    queryKey: ['dashboard', teamId, projectId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (projectId) params.set('projectId', projectId);
      const res = await apiFetch(`/api/teams/${teamId}/dashboard?${params}`);
      if (!res.ok) throw new Error('Failed to fetch dashboard');
      return res.json();
    },
    enabled: !!teamId,
    refetchInterval: 300000, // 5 minutes
  });
}
