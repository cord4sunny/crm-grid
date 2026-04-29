'use client';

import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export function useTeamEmailStats(teamId, { page = 1, limit = 5, from = null, to = null } = {}) {
  return useQuery({
    queryKey: ['team-email-stats', teamId, page, limit, from, to],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set('page', page);
      params.set('limit', limit);
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const res = await apiFetch(`/api/teams/${teamId}/members/email-stats?${params}`);
      if (!res.ok) throw new Error('Failed to fetch team email stats');
      return res.json();
    },
    enabled: !!teamId,
    refetchInterval: 300000,
  });
}

export async function exportEmailStats(teamId, { from = null, to = null } = {}) {
  const params = new URLSearchParams();
  params.set('page', '1');
  params.set('limit', '50');
  if (from) params.set('from', from);
  if (to) params.set('to', to);

  const res = await apiFetch(`/api/teams/${teamId}/members/email-stats?${params}`);
  if (!res.ok) throw new Error('Failed to fetch email stats for export');
  const data = await res.json();
  const members = data.members || [];

  // Build CSV
  const header = 'Member Name,Email,Role,Gmail Status,Connected Email,Emails Sent';
  const rows = members.map((m) => {
    const name = m.user ? [m.user.firstName, m.user.lastName].filter(p => p && p.trim() !== '-').join(' ').trim() || 'Unknown' : 'Unknown';
    const email = m.user?.email || '';
    const role = m.role || '';
    const gmailStatus = m.gmailConnected ? 'Connected' : 'Not Connected';
    const connectedEmail = m.connectedEmail || '';
    const sent = m.gmailConnected ? m.sentEmailCount : '';
    return `"${name}","${email}","${role}","${gmailStatus}","${connectedEmail}","${sent}"`;
  });

  const csv = [header, ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  const dateLabel = from && to ? `_${from}_to_${to}` : from ? `_from_${from}` : to ? `_to_${to}` : '';
  link.href = url;
  link.download = `team_email_overview${dateLabel}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
