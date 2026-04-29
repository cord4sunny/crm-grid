'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export function useOrg() {
  return useQuery({
    queryKey: ['org'],
    queryFn: async () => {
      const res = await apiFetch('/api/org');
      if (!res.ok) throw new Error('Failed to fetch organization');
      return res.json();
    },
  });
}

export function useUpdateOrg() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data) => {
      const res = await apiFetch('/api/org', {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to update organization');
      }
      return res.json();
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['org'], (old) => old ? { ...old, name: updated.name } : old);
      queryClient.invalidateQueries({ queryKey: ['org'] });
    },
  });
}
