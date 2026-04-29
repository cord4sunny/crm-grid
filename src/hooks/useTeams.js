'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export function useTeams() {
  return useQuery({
    queryKey: ['teams'],
    queryFn: async () => {
      const res = await apiFetch('/api/teams');
      if (!res.ok) throw new Error('Failed to fetch teams');
      const data = await res.json();
      return data.teams || [];
    },
  });
}

export function useTeam(teamId) {
  return useQuery({
    queryKey: ['team', teamId],
    queryFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}`);
      if (!res.ok) throw new Error('Failed to fetch team');
      return res.json();
    },
    enabled: !!teamId,
  });
}

export function useCreateTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data) => {
      const res = await apiFetch('/api/teams', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to create team');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
    },
  });
}

export function useUpdateTeam(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data) => {
      const res = await apiFetch(`/api/teams/${teamId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Failed to update team');
      return res.json();
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['team', teamId] });
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      // Optimistically update the teams list so sidebar reflects instantly
      queryClient.setQueriesData({ queryKey: ['teams'] }, (old) =>
        Array.isArray(old)
          ? old.map(t => ((t._id || t.id)?.toString() === teamId ? { ...t, name: updated.name } : t))
          : old
      );
    },
  });
}

export function useDeleteTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (teamId) => {
      const res = await apiFetch(`/api/teams/${teamId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete team');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
    },
  });
}

export function useTeamMembers(teamId) {
  return useQuery({
    queryKey: ['team:members', teamId],
    queryFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/members`);
      if (!res.ok) throw new Error('Failed to fetch members');
      const data = await res.json();
      return data.members || [];
    },
    enabled: !!teamId,
  });
}

export function useInviteMember(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data) => {
      const res = await apiFetch(`/api/teams/${teamId}/members/invite`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to invite member');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team:members', teamId] });
    },
  });
}

export function useUpdateMemberRole(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, role }) => {
      const res = await apiFetch(`/api/teams/${teamId}/members/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      if (!res.ok) throw new Error('Failed to update role');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team:members', teamId] });
      queryClient.invalidateQueries({ queryKey: ['team', teamId] });
    },
  });
}

export function useRemoveMember(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (userId) => {
      const res = await apiFetch(`/api/teams/${teamId}/members/${userId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to remove member');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team:members', teamId] });
      queryClient.invalidateQueries({ queryKey: ['team', teamId] });
    },
  });
}

export function useTeamSettings(teamId) {
  return useQuery({
    queryKey: ['team:settings', teamId],
    queryFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/settings`);
      if (!res.ok) throw new Error('Failed to fetch settings');
      return res.json();
    },
    enabled: !!teamId,
  });
}

export function useUpdateTeamSettings(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (settings) => {
      const res = await apiFetch(`/api/teams/${teamId}/settings`, {
        method: 'PATCH',
        body: JSON.stringify(settings),
      });
      if (!res.ok) throw new Error('Failed to update settings');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team:settings', teamId] });
      queryClient.invalidateQueries({ queryKey: ['team', teamId] });
    },
  });
}
