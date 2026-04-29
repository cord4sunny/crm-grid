'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export function useUpdateCallNotes(teamId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ callId, title, description }) => {
      const body = { description };
      if (title) body.title = title;
      const res = await apiFetch(
        `/api/teams/${teamId}/leads/${leadId}/calls/${callId}/notes`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to save call notes');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leadTimeline', teamId, leadId] });
      queryClient.invalidateQueries({ queryKey: ['activities'] });
    },
  });
}
