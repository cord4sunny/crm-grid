'use client';

import React, { useEffect, useRef, useState } from 'react';
import { PhoneOff, Mic, MicOff, Loader2, PhoneCall, FileText, Send, X } from 'lucide-react';
import { fetchBrowserCallToken } from '@/hooks/useCallLogs';
import { useUpdateCallNotes } from '@/hooks/useCallNotes';
import toast from 'react-hot-toast';

function formatDuration(seconds) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

const CALL_END_STATUSES = ['completed', 'failed', 'canceled', 'rejected'];

export default function BrowserCallWidget({ teamId, leadId, callLogId, to, leadTitle, onClose }) {
  const [status, setStatus] = useState('connecting');
  const [muted, setMuted] = useState(false);
  const [duration, setDuration] = useState(0);
  const deviceRef = useRef(null);
  const callRef = useRef(null);
  const timerRef = useRef(null);
  const startedAtRef = useRef(null);

  // ── Call notes state (shown after call ends) ────────────────────────────────
  const [showNotes, setShowNotes] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteDescription, setNoteDescription] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);

  const updateCallNotes = useUpdateCallNotes(teamId, leadId);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const { Device } = await import('@twilio/voice-sdk');
        const { token } = await fetchBrowserCallToken(teamId, leadId);
        if (cancelled) return;

        const device = new Device(token, { logLevel: 'warn', codecPreferences: ['opus', 'pcmu'] });
        deviceRef.current = device;

        device.on('error', (err) => {
          console.error('[Twilio Device] error', err);
          toast.error(err.message || 'Call device error');
          setStatus('failed');
        });

        await device.register();
        if (cancelled) return;

        const call = await device.connect({
          params: { To: to, callLogId },
        });
        callRef.current = call;

        call.on('accept', () => {
          setStatus('in-progress');
          startedAtRef.current = Date.now();
          timerRef.current = setInterval(() => {
            setDuration(Math.floor((Date.now() - startedAtRef.current) / 1000));
          }, 1000);
        });
        call.on('ringing', () => setStatus('ringing'));
        call.on('disconnect', () => {
          setStatus('completed');
          if (timerRef.current) clearInterval(timerRef.current);
        });
        call.on('cancel', () => {
          setStatus('canceled');
          if (timerRef.current) clearInterval(timerRef.current);
        });
        call.on('reject', () => {
          setStatus('rejected');
          if (timerRef.current) clearInterval(timerRef.current);
        });
      } catch (err) {
        console.error('[BrowserCallWidget] failed', err);
        toast.error(err.message || 'Could not start browser call');
        setStatus('failed');
      }
    })();

    return () => {
      cancelled = true;
      if (timerRef.current) clearInterval(timerRef.current);
      try {
        callRef.current?.disconnect();
      } catch {}
      try {
        deviceRef.current?.destroy();
      } catch {}
    };
  }, [teamId, leadId, callLogId, to]);

  const toggleMute = () => {
    if (!callRef.current) return;
    const next = !muted;
    callRef.current.mute(next);
    setMuted(next);
  };

  const hangup = () => {
    try {
      callRef.current?.disconnect();
    } catch {}
    setStatus('completed');
  };

  // ── Save call notes to the existing call timeline entry ─────────────────────
  const handleSaveNote = async () => {
    if (!noteDescription.trim()) {
      toast.error('Please add notes about the call');
      return;
    }
    setIsSavingNote(true);
    try {
      await updateCallNotes.mutateAsync({
        callId: callLogId,
        title: noteTitle.trim() || undefined,
        description: noteDescription.trim(),
      });
      toast.success('Call notes saved to timeline');
      onClose();
    } catch {
      toast.error('Failed to save call notes');
    } finally {
      setIsSavingNote(false);
    }
  };

  const labelForStatus = {
    connecting: 'Connecting…',
    ringing: 'Ringing…',
    'in-progress': 'In call',
    completed: 'Call ended',
    failed: 'Call failed',
    canceled: 'Cancelled',
    rejected: 'Rejected',
  }[status] || status;

  const callEnded = CALL_END_STATUSES.includes(status);

  return (
    <div className="fixed bottom-6 right-6 z-[70] w-80 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
      <div className="px-4 py-3 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider opacity-80">
          <PhoneCall size={14} />
          Browser Call
        </div>
        <div className="mt-1 font-bold truncate">{leadTitle || 'Lead'}</div>
        <div className="text-sm opacity-90">{to}</div>
      </div>

      {/* ── Call in progress / status view ─────────────────────────────────── */}
      {!showNotes && (
        <div className="p-5 text-center">
          <div className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider font-bold">
            {labelForStatus}
          </div>
          <div className="mt-2 text-3xl font-mono font-bold text-gray-900 dark:text-gray-100">
            {status === 'connecting' || status === 'ringing' ? (
              <Loader2 className="mx-auto animate-spin" size={28} />
            ) : (
              formatDuration(duration)
            )}
          </div>
          <div className="mt-5 flex items-center justify-center gap-4">
            <button
              onClick={toggleMute}
              disabled={status !== 'in-progress'}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors disabled:opacity-40 ${
                muted ? 'bg-red-100 text-red-600' : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200'
              }`}
              title={muted ? 'Unmute' : 'Mute'}
            >
              {muted ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
            {callEnded ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowNotes(true)}
                  className="px-4 h-12 rounded-full bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 flex items-center gap-2 transition-colors"
                >
                  <FileText size={15} />
                  Add Notes
                </button>
                <button
                  onClick={onClose}
                  className="px-4 h-12 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 text-sm font-bold hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                >
                  Skip
                </button>
              </div>
            ) : (
              <button
                onClick={hangup}
                className="w-12 h-12 rounded-full bg-red-600 text-white hover:bg-red-700 flex items-center justify-center"
                title="Hang up"
              >
                <PhoneOff size={18} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Call notes form (after call ends) ─────────────────────────────── */}
      {showNotes && (
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText size={15} className="text-indigo-600" />
              <h4 className="text-sm font-bold text-gray-900 dark:text-gray-100">Call Notes</h4>
            </div>
            <button
              onClick={() => setShowNotes(false)}
              className="p-1 rounded-md text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              <X size={14} />
            </button>
          </div>

          <div className="text-[11px] text-gray-400 dark:text-gray-500 font-medium">
            Duration: {formatDuration(duration)} &bull; {to}
          </div>

          {/* Notes (primary field) */}
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
              What was the call about? <span className="text-red-400">*</span>
            </label>
            <textarea
              autoFocus
              value={noteDescription}
              onChange={(e) => setNoteDescription(e.target.value)}
              placeholder="Key takeaways, next steps, action items..."
              rows={3}
              className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none resize-none"
            />
          </div>

          {/* Title (optional override) */}
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
              Update title <span className="text-gray-300 dark:text-gray-600 font-normal normal-case">(optional)</span>
            </label>
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="e.g. Follow-up call — discussed pricing"
              className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={handleSaveNote}
              disabled={isSavingNote || !noteDescription.trim()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white transition-colors"
            >
              {isSavingNote ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Send size={14} />
              )}
              Save to Timeline
            </button>
            <button
              onClick={onClose}
              disabled={isSavingNote}
              className="px-4 py-2.5 rounded-xl text-sm font-bold text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            >
              Skip
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
