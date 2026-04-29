'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch, getAccessToken } from '@/lib/api';

export function useLeadDocuments(teamId, leadId) {
  return useQuery({
    queryKey: ['leadDocuments', teamId, leadId],
    queryFn: async () => {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/documents`);
      if (!res.ok) throw new Error('Failed to fetch documents');
      const data = await res.json();
      return data.documents;
    },
    enabled: !!teamId && !!leadId,
  });
}

export function useUploadLeadDocument(teamId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file) => {
      const formData = new FormData();
      formData.append('file', file);

      // apiFetch sets Content-Type: application/json — for multipart we bypass it
      const token = getAccessToken();
      const res = await fetch(`/api/teams/${teamId}/leads/${leadId}/documents`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Upload failed');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leadDocuments', teamId, leadId] });
    },
  });
}

export function useDeleteLeadDocument(teamId, leadId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (documentId) => {
      const res = await apiFetch(
        `/api/teams/${teamId}/leads/${leadId}/documents/${documentId}`,
        { method: 'DELETE' }
      );
      if (!res.ok) throw new Error('Failed to delete document');
      return res.json();
    },
    onMutate: async (documentId) => {
      await queryClient.cancelQueries({ queryKey: ['leadDocuments', teamId, leadId] });
      const prev = queryClient.getQueryData(['leadDocuments', teamId, leadId]);
      queryClient.setQueryData(['leadDocuments', teamId, leadId], (old) =>
        old ? old.filter((d) => d._id !== documentId) : old
      );
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['leadDocuments', teamId, leadId], ctx.prev);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['leadDocuments', teamId, leadId] });
    },
  });
}

// Returns the download URL for a document
export function getDocumentDownloadUrl(teamId, leadId, documentId) {
  return `/api/teams/${teamId}/leads/${leadId}/documents/${documentId}`;
}
