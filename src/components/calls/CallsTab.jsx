'use client';

import React, { useState, useEffect } from 'react';
import { PhoneCall, PhoneOff, Clock, Loader2, Play, Download, Globe, Smartphone } from 'lucide-react';
import { useCallLogs } from '@/hooks/useCallLogs';
import { apiFetch } from '@/lib/api';
import dayjs from 'dayjs';

const STATUS_STYLES = {
  completed: 'bg-emerald-100 text-emerald-700',
  'in-progress': 'bg-blue-100 text-blue-700',
  ringing: 'bg-indigo-100 text-indigo-700',
  queued: 'bg-gray-100 text-gray-600',
  initiated: 'bg-gray-100 text-gray-600',
  failed: 'bg-red-100 text-red-700',
  'no-answer': 'bg-amber-100 text-amber-700',
  busy: 'bg-amber-100 text-amber-700',
  canceled: 'bg-gray-100 text-gray-600',
};

function formatDuration(seconds) {
  if (!seconds) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export function RecordingPlayer({ teamId, leadId, callId }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    let revoked = null;
    setLoading(true);
    setError(null);

    apiFetch(`/api/teams/${teamId}/leads/${leadId}/calls/${callId}?recording=1`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Could not load recording');
        const blob = await res.blob();
        if (cancelled) return;
        const url = URL.createObjectURL(blob);
        revoked = url;
        setBlobUrl(url);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (revoked) URL.revokeObjectURL(revoked);
    };
  }, [teamId, leadId, callId]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-gray-400">
        <Loader2 size={14} className="animate-spin" />
        Loading recording…
      </div>
    );
  }
  if (error) return <div className="text-xs text-red-500">{error}</div>;
  if (!blobUrl) return null;

  return (
    <div className="flex items-center gap-3">
      <audio controls src={blobUrl} className="h-9 max-w-full" />
      <a
        href={blobUrl}
        download={`call-${callId}.mp3`}
        className="text-xs font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1"
      >
        <Download size={12} />
        Download
      </a>
    </div>
  );
}

export default function CallsTab({ teamId, leadId }) {
  const { data: calls = [], isLoading } = useCallLogs(teamId, leadId);
  const [expandedId, setExpandedId] = useState(null);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-gray-400 py-10">
        <Loader2 size={16} className="animate-spin" />
        Loading calls…
      </div>
    );
  }

  if (!calls.length) {
    return (
      <div className="text-center py-16">
        <PhoneCall className="mx-auto mb-3 text-gray-300" size={40} />
        <h3 className="text-base font-bold text-gray-600 dark:text-gray-300">No calls yet</h3>
        <p className="text-sm text-gray-400 mt-1">Click the Call button above to start one.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 max-w-4xl">
      {calls.map((c) => {
        const isOpen = expandedId === c._id;
        const statusClass = STATUS_STYLES[c.status] || 'bg-gray-100 text-gray-600';
        const hasRecording = !!c.recordingSid;
        return (
          <div
            key={c._id}
            className="border border-gray-100 dark:border-gray-800 rounded-xl bg-white dark:bg-gray-900 overflow-hidden"
          >
            <div className="p-4 flex items-center gap-4">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                c.status === 'completed' ? 'bg-emerald-50' : c.status === 'failed' ? 'bg-red-50' : 'bg-indigo-50'
              }`}>
                {c.status === 'failed' || c.status === 'no-answer' ? (
                  <PhoneOff size={18} className="text-red-500" />
                ) : (
                  <PhoneCall size={18} className="text-indigo-600" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <div className="font-semibold text-sm text-gray-900 dark:text-gray-100 truncate">
                    {c.toNumber}
                  </div>
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${statusClass}`}>
                    {c.status}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    {c.mode === 'browser' ? <Globe size={10} /> : <Smartphone size={10} />}
                    {c.mode}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                  <span>{dayjs(c.createdAt).format('MMM D, YYYY h:mm A')}</span>
                  {c.agent && (
                    <span>· {c.agent.firstName} {c.agent.lastName}</span>
                  )}
                  {c.duration > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Clock size={11} />
                      {formatDuration(c.duration)}
                    </span>
                  )}
                </div>
              </div>
              {hasRecording && (
                <button
                  onClick={() => setExpandedId(isOpen ? null : c._id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                >
                  <Play size={12} />
                  {isOpen ? 'Hide' : 'Play'}
                </button>
              )}
            </div>
            {isOpen && hasRecording && (
              <div className="px-4 pb-4 pt-0">
                <RecordingPlayer teamId={teamId} leadId={leadId} callId={c._id} />
              </div>
            )}
            {!hasRecording && c.status === 'completed' && (
              <div className="px-4 pb-3 text-xs text-gray-400">Recording processing…</div>
            )}
            {c.errorMessage && (
              <div className="px-4 pb-3 text-xs text-red-500">{c.errorMessage}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}
