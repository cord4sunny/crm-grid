'use client';

import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export function useActivities(teamId, { from, to, projectId } = {}) {
  return useInfiniteQuery({
    queryKey: ['activities', teamId, projectId || null, from || null, to || null],
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams();
      params.set('limit', '20');
      if (pageParam) params.set('cursor', pageParam);
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (projectId) params.set('projectId', projectId);

      const res = await apiFetch(`/api/teams/${teamId}/activities?${params}`);
      if (!res.ok) throw new Error('Failed to fetch activities');
      return res.json();
    },
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: !!teamId,
  });
}

export function usePaginatedActivities(teamId, { page = 1, limit = 20, from, to, userId, projectId } = {}) {
  return useQuery({
    queryKey: ['activities', 'paginated', teamId, page, limit, from || null, to || null, userId || null, projectId || null],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', String(limit));
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (userId) params.set('userId', userId);
      if (projectId) params.set('projectId', projectId);

      const res = await apiFetch(`/api/teams/${teamId}/activities?${params}`);
      if (!res.ok) throw new Error('Failed to fetch activities');
      return res.json();
    },
    enabled: !!teamId,
    keepPreviousData: true,
  });
}

export function useLeadActivities(teamId, leadId) {
  return useQuery({
    queryKey: ['activities', teamId, leadId],
    queryFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/activities`);
      if (!res.ok) throw new Error('Failed to fetch lead activities');
      const data = await res.json();
      return data.activities || [];
    },
    enabled: !!teamId && !!leadId,
  });
}
