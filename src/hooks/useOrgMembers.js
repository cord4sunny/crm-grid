'use client';

import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

// Fetch all members (for dropdowns/selects — not paginated)
export function useOrgMembers() {
  return useQuery({
    queryKey: ['org', 'members', 'all'],
    queryFn: async () => {
      const res = await apiFetch('/api/org/members?page=1&limit=1000');
      if (!res.ok) throw new Error('Failed to fetch members');
      const data = await res.json();
      return data.members || [];
    },
  });
}

export function useOrgMembersPaged(page = 1, pageSize = 10) {
  return useQuery({
    queryKey: ['org', 'members', page, pageSize],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: String(pageSize) });
      const res = await apiFetch(`/api/org/members?${params}`);
      if (!res.ok) throw new Error('Failed to fetch members');
      return res.json(); // { members, total, page, totalPages }
    },
    placeholderData: keepPreviousData,
  });
}

export function usePendingInvites() {
  return useQuery({
    queryKey: ['org', 'invites'],
    queryFn: async () => {
      const res = await apiFetch('/api/org/members/invite');
      if (!res.ok) return [];
      return res.json();
    },
  });
}

export function useAddMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ firstName, lastName, email, password, role }) => {
      const res = await apiFetch('/api/org/members', {
        method: 'POST',
        body: JSON.stringify({ firstName, lastName, email, password, role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to add member');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org', 'members'] });
    },
  });
}

export function useInviteMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ email, role }) => {
      const res = await apiFetch('/api/org/members/invite', {
        method: 'POST',
        body: JSON.stringify({ email, role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to send invite');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org', 'invites'] });
    },
  });
}

export function useRemoveMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (userId) => {
      const res = await apiFetch(`/api/org/members/${userId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to remove member');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org', 'members'] });
    },
  });
}

export function useChangeMemberRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, role }) => {
      const res = await apiFetch(`/api/org/members/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update role');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org', 'members'] });
    },
  });
}

export function useChangeMemberPassword() {
  return useMutation({
    mutationFn: async ({ userId, password }) => {
      const res = await apiFetch(`/api/org/members/${userId}/password`, {
        method: 'PATCH',
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update password');
      return data;
    },
  });
}
