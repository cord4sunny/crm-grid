'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export function useCustomRoles() {
  return useQuery({
    queryKey: ['customRoles'],
    queryFn: async () => {
      const res = await apiFetch('/api/org/roles');
      if (!res.ok) return [];
      const data = await res.json();
      return data.roles || [];
    },
    staleTime: 60_000,
  });
}

export function useCreateCustomRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (name) => {
      const res = await apiFetch('/api/org/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.message || 'Failed to create role'); }
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['customRoles'] }),
  });
}

export function useDeleteCustomRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (roleId) => {
      const res = await apiFetch('/api/org/roles', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleId }),
      });
      if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.message || 'Failed to delete role'); }
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['customRoles'] }),
  });
}
