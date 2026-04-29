'use client';

import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export function useEmails(teamId, category, search = '') {
  return useInfiniteQuery({
    queryKey: ['emails', teamId, category, search],
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams();
      params.set('category', category);
      params.set('limit', '20');
      if (pageParam) params.set('cursor', pageParam);
      if (search) params.set('q', search);

      const res = await apiFetch(`/api/teams/${teamId}/emails?${params}`);
      if (!res.ok) throw new Error('Failed to fetch emails');
      return res.json();
    },
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: !!teamId,
  });
}

export function useEmail(teamId, emailId) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ['email', teamId, emailId],
    queryFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/emails/${emailId}`);
      if (!res.ok) throw new Error('Failed to fetch email');
      const data = await res.json();
      // Mark as read in list cache immediately
      updateEmailInListCache(queryClient, teamId, emailId, e => ({ ...e, isRead: true }));
      return data;
    },
    enabled: !!teamId && !!emailId,
  });
}

export function useComposeEmail(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data) => {
      const res = await apiFetch(`/api/teams/${teamId}/emails/compose`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Failed to send email');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emails', teamId] });
      queryClient.invalidateQueries({ queryKey: ['team-email-stats'] });
    },
  });
}

function updateEmailInListCache(queryClient, teamId, emailId, updater) {
  const queryCache = queryClient.getQueriesData({ queryKey: ['emails', teamId] });
  queryCache.forEach(([key, data]) => {
    if (!data?.pages) return;
    queryClient.setQueryData(key, {
      ...data,
      pages: data.pages.map(page => ({
        ...page,
        emails: page.emails.map(e =>
          (e._id || e.id) === emailId ? updater(e) : e
        ),
      })),
    });
  });
}

export function useMarkRead(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (emailId) => {
      const res = await apiFetch(`/api/teams/${teamId}/emails/${emailId}/read`, {
        method: 'PATCH',
      });
      if (!res.ok) throw new Error('Failed to toggle read');
      return res.json();
    },
    onMutate: async (emailId) => {
      await queryClient.cancelQueries({ queryKey: ['emails', teamId] });
      updateEmailInListCache(queryClient, teamId, emailId, e => ({ ...e, isRead: !e.isRead }));
    },
    // No onSettled invalidation — Gmail API has eventual consistency, optimistic is enough
  });
}

export function useStar(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (emailId) => {
      const res = await apiFetch(`/api/teams/${teamId}/emails/${emailId}/star`, {
        method: 'PATCH',
      });
      if (!res.ok) throw new Error('Failed to toggle star');
      return res.json();
    },
    onMutate: async (emailId) => {
      await queryClient.cancelQueries({ queryKey: ['emails', teamId] });
      updateEmailInListCache(queryClient, teamId, emailId, e => ({ ...e, isStarred: !e.isStarred }));
    },
  });
}

export function useMoveCategory(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ emailId, category }) => {
      const res = await apiFetch(`/api/teams/${teamId}/emails/${emailId}/category`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category }),
      });
      if (!res.ok) throw new Error('Failed to move email');
      return res.json();
    },
    onMutate: async ({ emailId }) => {
      await queryClient.cancelQueries({ queryKey: ['emails', teamId] });
      // Optimistically remove from current list
      const queryCache = queryClient.getQueriesData({ queryKey: ['emails', teamId] });
      queryCache.forEach(([key, data]) => {
        if (!data?.pages) return;
        queryClient.setQueryData(key, {
          ...data,
          pages: data.pages.map(page => ({
            ...page,
            emails: page.emails.filter(e => (e._id || e.id) !== emailId),
          })),
        });
      });
      return { queryCache };
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['emails', teamId] });
    },
  });
}

export function useDeleteEmail(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (emailId) => {
      const res = await apiFetch(`/api/teams/${teamId}/emails/${emailId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete email');
      return res.json();
    },
    onMutate: async (emailId) => {
      await queryClient.cancelQueries({ queryKey: ['emails', teamId] });
      const queryCache = queryClient.getQueriesData({ queryKey: ['emails', teamId] });
      queryCache.forEach(([key, data]) => {
        if (!data?.pages) return;
        queryClient.setQueryData(key, {
          ...data,
          pages: data.pages.map(page => ({
            ...page,
            emails: page.emails.filter(e => (e._id || e.id) !== emailId),
          })),
        });
      });
      return { queryCache };
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['emails', teamId] });
    },
  });
}

export function useSyncEmails(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/emails/sync`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Failed to sync emails');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['emails', teamId] });
    },
  });
}
