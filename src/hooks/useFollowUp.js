'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

function invalidateLead(qc, teamId, leadId) {
  qc.invalidateQueries({ queryKey: ['leads', teamId, leadId] });
  qc.invalidateQueries({ queryKey: ['leads', teamId] });
  qc.invalidateQueries({ queryKey: ['leads-paged', teamId] });
  qc.invalidateQueries({ queryKey: ['follow-ups', 'active', teamId] });
}

export function useSetFollowUp(teamId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ leadId, scheduledAt, scheduledTimezone }) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/follow-up`, {
        method: 'POST',
        body: JSON.stringify({ scheduledAt, scheduledTimezone }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to set follow-up');
      }
      return res.json();
    },
    onSuccess: (_, { leadId }) => invalidateLead(qc, teamId, leadId),
  });
}

export function useClearFollowUp(teamId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ leadId }) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/follow-up`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to clear follow-up');
      }
      return res.json();
    },
    onSuccess: (_, { leadId }) => invalidateLead(qc, teamId, leadId),
  });
}

export function useCompleteFollowUp(teamId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ leadId }) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/follow-up/complete`, {
        method: 'POST',
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to complete follow-up');
      }
      return res.json();
    },
    onSuccess: (_, { leadId }) => invalidateLead(qc, teamId, leadId),
  });
}

export function useSnoozeFollowUp(teamId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ leadId }) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/follow-up/snooze`, {
        method: 'POST',
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to snooze follow-up');
      }
      return res.json();
    },
    onSuccess: (_, { leadId }) => invalidateLead(qc, teamId, leadId),
  });
}

export function useActiveFollowUps(teamId, { enabled = true } = {}) {
  return useQuery({
    queryKey: ['follow-ups', 'active', teamId],
    queryFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/follow-ups/active`);
      if (!res.ok) throw new Error('Failed to fetch active follow-ups');
      return res.json();
    },
    enabled: enabled && !!teamId,
    refetchInterval: 60 * 1000,
    refetchOnWindowFocus: true,
    staleTime: 55 * 1000,
  });
}
