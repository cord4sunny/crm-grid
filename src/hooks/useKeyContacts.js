'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export function useKeyContacts(teamId, leadId) {
  return useQuery({
    queryKey: ['keyContacts', teamId, leadId],
    queryFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/key-contacts`);
      if (!res.ok) throw new Error('Failed to fetch key contacts');
      const data = await res.json();
      return data.contacts;
    },
    enabled: !!teamId && !!leadId,
  });
}

export function useAddKeyContact(teamId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, email, phone }) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/key-contacts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to add contact');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['keyContacts', teamId, leadId] });
    },
  });
}

export function useUpdateKeyContact(teamId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ contactId, name, phone }) => {
      const res = await apiFetch(
        `/api/teams/${teamId}/leads/${leadId}/key-contacts/${contactId}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, phone }),
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to update contact');
      }
      return res.json();
    },
    onMutate: async ({ contactId, name, phone }) => {
      await queryClient.cancelQueries({ queryKey: ['keyContacts', teamId, leadId] });
      const prev = queryClient.getQueryData(['keyContacts', teamId, leadId]);
      queryClient.setQueryData(['keyContacts', teamId, leadId], (old) =>
        old ? old.map((c) => (c._id === contactId ? { ...c, name, phone } : c)) : old
      );
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['keyContacts', teamId, leadId], ctx.prev);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['keyContacts', teamId, leadId] });
    },
  });
}

export function useRemoveKeyContact(teamId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (contactId) => {
      const res = await apiFetch(
        `/api/teams/${teamId}/leads/${leadId}/key-contacts/${contactId}`,
        { method: 'DELETE' }
      );
      if (!res.ok) throw new Error('Failed to remove contact');
      return res.json();
    },
    onMutate: async (contactId) => {
      await queryClient.cancelQueries({ queryKey: ['keyContacts', teamId, leadId] });
      const prev = queryClient.getQueryData(['keyContacts', teamId, leadId]);
      queryClient.setQueryData(['keyContacts', teamId, leadId], (old) =>
        old ? old.filter((c) => c._id !== contactId) : old
      );
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['keyContacts', teamId, leadId], ctx.prev);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['keyContacts', teamId, leadId] });
    },
  });
}
