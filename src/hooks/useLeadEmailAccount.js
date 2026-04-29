'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

// GET connected account status for current user + team
export function useLeadEmailAccount(teamId) {
  return useQuery({
    queryKey: ['leadEmailAccount', teamId],
    queryFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/lead-email-account`);
      if (!res.ok) throw new Error('Failed to fetch lead email account');
      return res.json();
    },
    enabled: !!teamId,
    staleTime: 30_000,
  });
}

// Start Gmail OAuth — redirects browser to Google
export function useConnectLeadEmailAccount(teamId) {
  return useMutation({
    mutationFn: async () => {
      // Capture current page (path + hash) so OAuth callback can redirect back here
      const returnTo = window.location.pathname + (window.location.hash || '#leads');
      const res = await apiFetch(`/api/teams/${teamId}/lead-email-account/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ returnTo }),
      });
      if (!res.ok) throw new Error('Failed to start Gmail connection');
      const { authUrl } = await res.json();
      window.location.href = authUrl;
    },
  });
}

// Disconnect Gmail for this team
export function useDisconnectLeadEmailAccount(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/lead-email-account`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to disconnect lead email account');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leadEmailAccount', teamId] });
    },
  });
}
