'use client';

import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

// Fetch emails for a specific lead (filtered by lead's email address in Gmail)
// tab: 'unread' | 'read' | 'sent'
// emailConnected: boolean — only fetch when Gmail is actually connected
export function useLeadEmails(teamId, leadId, tab = 'unread', emailConnected = false) {
  return useInfiniteQuery({
    queryKey: ['leadEmails', teamId, leadId, tab],
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams();
      params.set('tab', tab);
      params.set('limit', '20');
      if (pageParam) params.set('cursor', pageParam);

      const res = await apiFetch(
        `/api/teams/${teamId}/leads/${leadId}/emails?${params}`
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw Object.assign(new Error(err.message || 'Failed to fetch emails'), { code: err.error });
      }
      return res.json();
    },
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: !!teamId && !!leadId && emailConnected,
    staleTime: 30_000,
    retry: 1,
  });
}

// Fetch a single email's full body
export function useLeadEmailDetail(teamId, leadId, messageId) {
  return useQuery({
    queryKey: ['leadEmailDetail', teamId, leadId, messageId],
    queryFn: async () => {
      const res = await apiFetch(
        `/api/teams/${teamId}/leads/${leadId}/emails/${messageId}`
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to fetch email');
      }
      const data = await res.json();
      return data.email;
    },
    enabled: !!teamId && !!leadId && !!messageId,
    staleTime: 60_000,
  });
}

// Send an email to the lead
export function useComposeLeadEmail(teamId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ subject, body }) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/emails`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, body }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to send email');
      }
      return res.json();
    },
    onSuccess: () => {
      // Refresh the sent tab
      queryClient.invalidateQueries({ queryKey: ['leadEmails', teamId, leadId, 'sent'] });
    },
  });
}
