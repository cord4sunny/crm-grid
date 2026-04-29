'use client';

import { useQuery, useInfiniteQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export function useLeads(teamId, filters = {}, projectId = null, limit = 50) {
  return useInfiniteQuery({
    queryKey: ['leads', teamId, projectId, filters, limit],
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams();
      params.set('limit', String(limit));
      if (pageParam) params.set('cursor', pageParam);
      if (filters.source) params.set('source', filters.source);
      if (filters.owner) params.set('owner', filters.owner);
      if (filters.label) params.set('label', filters.label);
      if (filters.status) params.set('status', filters.status);
      if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
      if (filters.dateTo) params.set('dateTo', filters.dateTo);
      if (projectId) params.set('projectId', projectId);

      const res = await apiFetch(`/api/teams/${teamId}/leads?${params}`);
      if (!res.ok) throw new Error('Failed to fetch leads');
      return res.json();
    },
    initialPageParam: null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: !!teamId,
  });
}

export function useLeadsPaged(teamId, filters = {}, page = 1, pageSize = 20, projectId = null) {
  return useQuery({
    queryKey: ['leads-paged', teamId, projectId, filters, page, pageSize],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set('paged', '1');
      params.set('page', String(page));
      params.set('limit', String(pageSize));
      if (filters.source) params.set('source', filters.source);
      if (filters.owner) params.set('owner', filters.owner);
      if (filters.label) params.set('label', filters.label);
      if (filters.status) params.set('status', filters.status);
      if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
      if (filters.dateTo) params.set('dateTo', filters.dateTo);
      if (projectId) params.set('projectId', projectId);
      const res = await apiFetch(`/api/teams/${teamId}/leads?${params}`);
      if (!res.ok) throw new Error('Failed to fetch leads');
      return res.json();
    },
    enabled: !!teamId,
    placeholderData: keepPreviousData,
  });
}

export function useLeadFilterOptions(teamId, projectId = null) {
  return useQuery({
    queryKey: ['lead-filter-options', teamId, projectId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (projectId) params.set('projectId', projectId);
      const res = await apiFetch(`/api/teams/${teamId}/leads/filter-options?${params}`);
      if (!res.ok) throw new Error('Failed to fetch filter options');
      return res.json();
    },
    enabled: !!teamId,
    staleTime: 60 * 1000,
  });
}

export function useLead(teamId, leadId) {
  return useQuery({
    queryKey: ['leads', teamId, leadId],
    queryFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}`);
      if (!res.ok) throw new Error('Failed to fetch lead');
      return res.json();
    },
    enabled: !!teamId && !!leadId,
  });
}

export function useSearchLeads(teamId, query) {
  return useQuery({
    queryKey: ['leads:search', teamId, query],
    queryFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/search?q=${encodeURIComponent(query)}`);
      if (!res.ok) throw new Error('Failed to search leads');
      const data = await res.json();
      return data.leads || [];
    },
    enabled: !!teamId && !!query && query.length > 1,
  });
}

export function useCreateLead(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to create lead');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads', teamId] });
      queryClient.invalidateQueries({ queryKey: ['leads-paged', teamId] });
      queryClient.invalidateQueries({ queryKey: ['pipelines', teamId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', teamId] });
    },
  });
}

export function useUpdateLead(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ leadId, data }) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to update lead');
      }
      return res.json();
    },
    onSuccess: (updatedLead) => {
      queryClient.invalidateQueries({ queryKey: ['leads', teamId] });
      queryClient.invalidateQueries({ queryKey: ['leads-paged', teamId] });
      queryClient.invalidateQueries({ queryKey: ['pipelines', teamId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', teamId] });
      if (updatedLead._id) {
        queryClient.invalidateQueries({ queryKey: ['leads', teamId, updatedLead._id] });
      }
    },
  });
}

export function useDeleteLead(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (leadId) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete lead');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads', teamId] });
      queryClient.invalidateQueries({ queryKey: ['leads-paged', teamId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', teamId] });
    },
  });
}

export function useBulkImportLeads(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ leads, projectId }) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/bulk`, {
        method: 'POST',
        body: JSON.stringify({ leads, ...(projectId && { projectId }) }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to start bulk import');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads', teamId] });
      queryClient.invalidateQueries({ queryKey: ['leads-paged', teamId] });
    },
  });
}

export function useBulkDeleteLeads(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ leadIds }) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/bulk-delete`, {
        method: 'POST',
        body: JSON.stringify({ leadIds }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to bulk delete leads');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads', teamId] });
      queryClient.invalidateQueries({ queryKey: ['leads-paged', teamId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', teamId] });
      queryClient.invalidateQueries({ queryKey: ['pipelines', teamId] });
    },
  });
}

export function useBulkAssignLeads(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ leadIds, ownerId }) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/bulk-assign`, {
        method: 'PATCH',
        body: JSON.stringify({ leadIds, ownerId }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to bulk assign leads');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads', teamId] });
      queryClient.invalidateQueries({ queryKey: ['leads-paged', teamId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', teamId] });
    },
  });
}

export function useMarkLeadStatus(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ leadId, status, lostReason }) => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, ...(lostReason && { lostReason }) }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to update lead status');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads', teamId] });
      queryClient.invalidateQueries({ queryKey: ['leads-paged', teamId] });
      queryClient.invalidateQueries({ queryKey: ['pipelines', teamId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', teamId] });
    },
  });
}
