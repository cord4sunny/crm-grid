'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export function useLeadMilestones(teamId, leadId) {
  return useQuery({
    queryKey: ['leadMilestones', teamId, leadId],
    queryFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/milestones`);
      if (!res.ok) throw new Error('Failed to fetch milestones');
      const data = await res.json();
      return data.milestones;
    },
    enabled: !!teamId && !!leadId,
  });
}

export function useCreateLeadMilestone(teamId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ title, dueDate, status }) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/milestones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, dueDate, status }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to create milestone');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leadMilestones', teamId, leadId] });
    },
  });
}

export function useUpdateLeadMilestone(teamId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ milestoneId, ...fields }) => {
      const res = await apiFetch(
        `/api/teams/${teamId}/leads/${leadId}/milestones/${milestoneId}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(fields),
        }
      );
      if (!res.ok) throw new Error('Failed to update milestone');
      return res.json();
    },
    onMutate: async ({ milestoneId, ...fields }) => {
      await queryClient.cancelQueries({ queryKey: ['leadMilestones', teamId, leadId] });
      const prev = queryClient.getQueryData(['leadMilestones', teamId, leadId]);
      queryClient.setQueryData(['leadMilestones', teamId, leadId], (old) =>
        old
          ? old.map((m) => (m._id === milestoneId ? { ...m, ...fields } : m))
          : old
      );
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['leadMilestones', teamId, leadId], ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['leadMilestones', teamId, leadId] });
    },
  });
}

export function useDeleteLeadMilestone(teamId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (milestoneId) => {
      const res = await apiFetch(
        `/api/teams/${teamId}/leads/${leadId}/milestones/${milestoneId}`,
        { method: 'DELETE' }
      );
      if (!res.ok) throw new Error('Failed to delete milestone');
      return res.json();
    },
    onMutate: async (milestoneId) => {
      await queryClient.cancelQueries({ queryKey: ['leadMilestones', teamId, leadId] });
      const prev = queryClient.getQueryData(['leadMilestones', teamId, leadId]);
      queryClient.setQueryData(['leadMilestones', teamId, leadId], (old) =>
        old ? old.filter((m) => m._id !== milestoneId) : old
      );
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['leadMilestones', teamId, leadId], ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['leadMilestones', teamId, leadId] });
    },
  });
}
