'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export function useLeadTimeline(teamId, leadId) {
  return useQuery({
    queryKey: ['leadTimeline', teamId, leadId],
    queryFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/timeline`);
      if (!res.ok) throw new Error('Failed to fetch timeline');
      const data = await res.json();
      return data.entries;
    },
    enabled: !!teamId && !!leadId,
  });
}

export function useCreateLeadTimelineEntry(teamId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ title, description, eventDate, type }) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/timeline`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, eventDate, type }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to create timeline entry');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leadTimeline', teamId, leadId] });
      // Also refresh activities so the entry appears in the Activities/Updates dashboard instantly
      queryClient.invalidateQueries({ queryKey: ['activities'] });
    },
  });
}

export function useUpdateLeadTimelineEntry(teamId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ entryId, ...fields }) => {
      const res = await apiFetch(
        `/api/teams/${teamId}/leads/${leadId}/timeline/${entryId}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(fields),
        }
      );
      if (!res.ok) throw new Error('Failed to update timeline entry');
      return res.json();
    },
    onMutate: async ({ entryId, ...fields }) => {
      await queryClient.cancelQueries({ queryKey: ['leadTimeline', teamId, leadId] });
      const prev = queryClient.getQueryData(['leadTimeline', teamId, leadId]);
      queryClient.setQueryData(['leadTimeline', teamId, leadId], (old) =>
        old
          ? old.map((e) => (e._id === entryId ? { ...e, ...fields } : e))
          : old
      );
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['leadTimeline', teamId, leadId], ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['leadTimeline', teamId, leadId] });
    },
  });
}

export function useDeleteLeadTimelineEntry(teamId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (entryId) => {
      const res = await apiFetch(
        `/api/teams/${teamId}/leads/${leadId}/timeline/${entryId}`,
        { method: 'DELETE' }
      );
      if (!res.ok) throw new Error('Failed to delete timeline entry');
      return res.json();
    },
    onMutate: async (entryId) => {
      await queryClient.cancelQueries({ queryKey: ['leadTimeline', teamId, leadId] });
      const prev = queryClient.getQueryData(['leadTimeline', teamId, leadId]);
      queryClient.setQueryData(['leadTimeline', teamId, leadId], (old) =>
        old ? old.filter((e) => e._id !== entryId) : old
      );
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['leadTimeline', teamId, leadId], ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['leadTimeline', teamId, leadId] });
    },
  });
}
