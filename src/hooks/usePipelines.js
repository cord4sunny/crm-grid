'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export function usePipelines(teamId, projectId = null) {
  return useQuery({
    queryKey: ['pipelines', teamId, projectId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (projectId) params.set('projectId', projectId);
      const res = await apiFetch(`/api/teams/${teamId}/pipelines?${params}`);
      if (!res.ok) throw new Error('Failed to fetch pipelines');
      const data = await res.json();
      return data.pipelines || [];
    },
    enabled: !!teamId,
  });
}

export function useCreatePipeline(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data) => {
      const res = await apiFetch(`/api/teams/${teamId}/pipelines`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to create pipeline');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pipelines', teamId] });
    },
  });
}

export function useUpdatePipeline(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ pipelineId, data }) => {
      const res = await apiFetch(`/api/teams/${teamId}/pipelines/${pipelineId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Failed to update pipeline');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pipelines', teamId] });
    },
  });
}

export function useDeletePipeline(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (pipelineId) => {
      const res = await apiFetch(`/api/teams/${teamId}/pipelines/${pipelineId}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete pipeline');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pipelines', teamId] });
    },
  });
}

export function useMoveLead(teamId, pipelineId, projectId = null) {
  const queryClient = useQueryClient();
  const queryKey = ['pipelines', teamId, projectId];
  return useMutation({
    mutationFn: async ({ leadId, fromStageId, toStageId, newPosition, leadData }) => {
      const res = await apiFetch(`/api/teams/${teamId}/pipelines/${pipelineId}/move`, {
        method: 'PATCH',
        body: JSON.stringify({ leadId, fromStageId, toStageId, newPosition }),
      });
      if (!res.ok) throw new Error('Failed to move lead');
      return res.json();
    },
    onMutate: async ({ leadId, fromStageId, toStageId, newPosition, leadData }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey });

      // Snapshot previous value
      const previousPipelines = queryClient.getQueryData(queryKey);

      // Optimistic update
      queryClient.setQueryData(queryKey, (old) => {
        if (!old) return old;
        return old.map(p => {
          if ((p._id || p.id)?.toString() !== pipelineId?.toString()) return p;
          const newStages = p.stages.map(s => {
            const stageId = (s._id || s.id)?.toString();

            if (stageId === fromStageId && stageId === toStageId) {
              // Same stage reorder
              const leads = [...(s.leads || [])];
              const movedIndex = leads.findIndex(l => (l._id || l.id)?.toString() === leadId);
              if (movedIndex === -1) return s;
              const [movedLead] = leads.splice(movedIndex, 1);
              leads.splice(newPosition, 0, movedLead);
              return { ...s, leads };
            }

            if (stageId === fromStageId) {
              // Remove from source
              return {
                ...s,
                leads: (s.leads || []).filter(l => (l._id || l.id)?.toString() !== leadId),
              };
            }

            if (stageId === toStageId) {
              // Find the lead from source stage, or use provided leadData when adding from outside pipeline
              const sourcePipeline = old.find(pp => (pp._id || pp.id)?.toString() === pipelineId?.toString());
              const sourceStage = sourcePipeline?.stages.find(ss => (ss._id || ss.id)?.toString() === fromStageId);
              const movedLead = sourceStage?.leads?.find(l => (l._id || l.id)?.toString() === leadId)
                || (leadData ? { ...leadData, _id: leadId, position: newPosition } : null);
              if (!movedLead) return s;

              const leads = [...(s.leads || [])];
              leads.splice(newPosition, 0, movedLead);
              return { ...s, leads };
            }

            return s;
          });
          return { ...p, stages: newStages };
        });
      });

      return { previousPipelines };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      if (context?.previousPipelines) {
        queryClient.setQueryData(queryKey, context.previousPipelines);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['pipelines', teamId] });
    },
  });
}

export function useAddStage(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ pipelineId, name }) => {
      const res = await apiFetch(`/api/teams/${teamId}/pipelines/${pipelineId}/stages`, {
        method: 'POST',
        body: JSON.stringify({ name }),
      });
      if (!res.ok) throw new Error('Failed to add stage');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pipelines', teamId] });
    },
  });
}

export function useUpdateStage(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ pipelineId, stageId, name }) => {
      const res = await apiFetch(`/api/teams/${teamId}/pipelines/${pipelineId}/stages/${stageId}`, {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      });
      if (!res.ok) throw new Error('Failed to update stage');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pipelines', teamId] });
    },
  });
}

export function useDeleteStage(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ pipelineId, stageId }) => {
      const res = await apiFetch(`/api/teams/${teamId}/pipelines/${pipelineId}/stages/${stageId}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to delete stage');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pipelines', teamId] });
    },
  });
}

export function useReorderStages(teamId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ pipelineId, stageIds }) => {
      const res = await apiFetch(`/api/teams/${teamId}/pipelines/${pipelineId}/stages/reorder`, {
        method: 'PATCH',
        body: JSON.stringify({ stageIds }),
      });
      if (!res.ok) throw new Error('Failed to reorder stages');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pipelines', teamId] });
    },
  });
}
