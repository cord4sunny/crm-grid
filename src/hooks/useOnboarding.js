'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export function useOnboardingItems(teamId, leadId) {
  return useQuery({
    queryKey: ['onboarding', teamId, leadId],
    queryFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/onboarding`);
      if (!res.ok) throw new Error('Failed to fetch onboarding items');
      const data = await res.json();
      return data.items || [];
    },
    enabled: !!teamId && !!leadId,
  });
}

export function useCreateItem(teamId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/onboarding`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Failed to create onboarding item');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['onboarding', teamId, leadId] });
    },
  });
}

export function useUpdateItem(teamId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ itemId, data }) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/onboarding/${itemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Failed to update onboarding item');
      return res.json();
    },
    onMutate: async ({ itemId, data }) => {
      await queryClient.cancelQueries({ queryKey: ['onboarding', teamId, leadId] });
      const previousItems = queryClient.getQueryData(['onboarding', teamId, leadId]);
      queryClient.setQueryData(['onboarding', teamId, leadId], (old) => {
        if (!old) return old;
        return old.map(item =>
          (item._id || item.id) === itemId ? { ...item, ...data } : item
        );
      });
      return { previousItems };
    },
    onError: (err, variables, context) => {
      if (context?.previousItems) {
        queryClient.setQueryData(['onboarding', teamId, leadId], context.previousItems);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['onboarding', teamId, leadId] });
    },
  });
}

export function useDeleteItem(teamId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (itemId) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/onboarding/${itemId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete onboarding item');
      return res.json();
    },
    onMutate: async (itemId) => {
      await queryClient.cancelQueries({ queryKey: ['onboarding', teamId, leadId] });
      const previousItems = queryClient.getQueryData(['onboarding', teamId, leadId]);
      queryClient.setQueryData(['onboarding', teamId, leadId], (old) => {
        if (!old) return old;
        return old.filter(item => (item._id || item.id) !== itemId);
      });
      return { previousItems };
    },
    onError: (err, variables, context) => {
      if (context?.previousItems) {
        queryClient.setQueryData(['onboarding', teamId, leadId], context.previousItems);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['onboarding', teamId, leadId] });
    },
  });
}

export function useInitOnboarding(teamId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/onboarding`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'init', initDefaults: true }),
      });
      if (!res.ok) throw new Error('Failed to initialize onboarding');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['onboarding', teamId, leadId] });
    },
  });
}
