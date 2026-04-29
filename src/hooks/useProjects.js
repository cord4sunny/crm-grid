'use client';

import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

// Fetch all projects (for dashboard/sidebar — not paginated)
export function useProjects(teamId) {
  return useQuery({
    queryKey: ['projects', teamId, 'all'],
    queryFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/projects?page=1&limit=1000`);
      if (!res.ok) throw new Error('Failed to fetch projects');
      const data = await res.json();
      return data.projects || [];
    },
    enabled: !!teamId,
  });
}

export function useProjectsPaged(teamId, page = 1, pageSize = 10) {
  return useQuery({
    queryKey: ['projects', teamId, page, pageSize],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: String(pageSize) });
      const res = await apiFetch(`/api/teams/${teamId}/projects?${params}`);
      if (!res.ok) throw new Error('Failed to fetch projects');
      return res.json(); // { projects, total, page, totalPages }
    },
    enabled: !!teamId,
    placeholderData: keepPreviousData,
  });
}

export function useCreateProject(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data) => {
      const res = await apiFetch(`/api/teams/${teamId}/projects`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to create project');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', teamId] });
    },
  });
}

export function useUpdateProject(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ projectId, data }) => {
      const res = await apiFetch(`/api/teams/${teamId}/projects/${projectId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to update project');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', teamId] });
    },
  });
}

export function useDeleteProject(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (projectId) => {
      const res = await apiFetch(`/api/teams/${teamId}/projects/${projectId}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to delete project');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', teamId] });
    },
  });
}
