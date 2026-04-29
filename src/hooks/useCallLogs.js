'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch, getAccessToken } from '@/lib/api';

export function useCallLogs(teamId, leadId) {
  return useQuery({
    queryKey: ['callLogs', teamId, leadId],
    queryFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/calls`);
      if (!res.ok) throw new Error('Failed to fetch calls');
      const data = await res.json();
      return data.calls;
    },
    enabled: !!teamId && !!leadId,
    refetchInterval: 10000,
  });
}

export function useInitiateCall(teamId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ to, mode, defaultCountry = 'IN' }) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/calls`, {
        method: 'POST',
        body: JSON.stringify({ to, mode, defaultCountry }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Failed to initiate call');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['callLogs', teamId, leadId] });
    },
  });
}

export async function fetchBrowserCallToken(teamId, leadId) {
  const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/calls/token`, {
    method: 'POST',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Failed to get call token');
  return data;
}

export function getRecordingStreamUrl(teamId, leadId, callId) {
  const token = getAccessToken();
  return {
    url: `/api/teams/${teamId}/leads/${leadId}/calls/${callId}?recording=1`,
    authHeader: token ? `Bearer ${token}` : null,
  };
}
