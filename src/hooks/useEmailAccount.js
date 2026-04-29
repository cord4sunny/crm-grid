'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export function useEmailAccount() {
  return useQuery({
    queryKey: ['email-account'],
    queryFn: async () => {
      const res = await apiFetch('/api/users/me/email-account');
      if (!res.ok) {
        // On auth error, return not connected instead of throwing
        if (res.status === 401) return { connected: false };
        throw new Error('Failed to fetch email account');
      }
      return res.json();
    },
    retry: 1,
    refetchOnWindowFocus: true,
  });
}

export function useConnectEmailAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      // Capture current page (path + hash) so OAuth callback can redirect back here
      const returnTo = window.location.pathname + (window.location.hash || '#inbox');
      const res = await apiFetch('/api/users/me/email-account/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ returnTo }),
      });
      if (!res.ok) throw new Error('Failed to start email connection');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['email-account'] });
    },
  });
}

export function useDisconnectEmailAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await apiFetch('/api/users/me/email-account', {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to disconnect email account');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['email-account'] });
      queryClient.removeQueries({ queryKey: ['emails'] });
    },
  });
}
