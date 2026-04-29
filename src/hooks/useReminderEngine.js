'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useActiveFollowUps, useCompleteFollowUp, useSnoozeFollowUp } from '@/hooks/useFollowUp';
import { useMe } from '@/hooks/useUser';

const TICK_MS = 5000;

function playChime() {
  if (typeof window === 'undefined') return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const tones = [
      { f: 880, t: now, d: 0.18 },
      { f: 1318, t: now + 0.16, d: 0.22 },
    ];
    for (const { f, t, d } of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + d + 0.05);
    }
    setTimeout(() => ctx.close().catch(() => {}), 700);
  } catch {
    // Silent fail — audio not available
  }
}

export function useReminderEngine(teamId) {
  const { data, refetch } = useActiveFollowUps(teamId, { enabled: !!teamId });
  const completeFollowUp = useCompleteFollowUp(teamId);
  const snoozeFollowUp = useSnoozeFollowUp(teamId);
  const { data: me } = useMe();
  const muted = !!me?.followUpReminderSoundMuted;

  const lastFiredRef = useRef(new Map());
  const queueRef = useRef([]);
  const actedRef = useRef(new Set());
  const [currentLeadId, setCurrentLeadId] = useState(null);

  const reminders = useMemo(() => data?.reminders || [], [data?.reminders]);
  const settings = useMemo(
    () => data?.settings || { beforeGapMinutes: 120, afterGapMinutes: 120, intervalMinutes: 15, enabled: true },
    [data?.settings]
  );

  const remindersById = useMemo(() => {
    const map = new Map();
    for (const r of reminders) map.set(r.leadId, r);
    return map;
  }, [reminders]);

  const showNext = useCallback(() => {
    while (queueRef.current.length > 0) {
      const leadId = queueRef.current.shift();
      if (remindersById.has(leadId)) {
        setCurrentLeadId(leadId);
        return;
      }
    }
  }, [remindersById]);

  // Continuous chime loop while a reminder is active and user hasn't acted.
  useEffect(() => {
    if (!currentLeadId || muted) return;
    playChime();
    const ringId = setInterval(playChime, 1200);
    return () => clearInterval(ringId);
  }, [currentLeadId, muted]);

  useEffect(() => {
    if (!settings.enabled) return;
    if (reminders.length === 0) return;

    const tick = () => {
      const now = Date.now();
      const intervalMs = settings.intervalMinutes * 60 * 1000;
      const beforeMs = settings.beforeGapMinutes * 60 * 1000;
      const afterMs = settings.afterGapMinutes * 60 * 1000;

      for (const r of reminders) {
        // Skip leads that were just snoozed/completed — refetch may not have landed yet
        if (actedRef.current.has(r.leadId)) continue;

        const scheduled = new Date(r.scheduledAt).getTime();
        const windowStart = scheduled - beforeMs;
        const windowEnd = scheduled + afterMs;
        if (now < windowStart || now > windowEnd) continue;

        const snoozedUntil = r.snoozedUntil ? new Date(r.snoozedUntil).getTime() : 0;
        if (snoozedUntil > now) continue;

        const lastFired = lastFiredRef.current.get(r.leadId) ?? windowStart - intervalMs;
        if (now < lastFired + intervalMs) continue;

        lastFiredRef.current.set(r.leadId, now);
        if (currentLeadId !== r.leadId && !queueRef.current.includes(r.leadId)) {
          queueRef.current.push(r.leadId);
        }
      }

      if (!currentLeadId) showNext();
    };

    tick();
    const id = setInterval(tick, TICK_MS);
    return () => clearInterval(id);
  }, [reminders, settings.enabled, settings.intervalMinutes, settings.beforeGapMinutes, settings.afterGapMinutes, currentLeadId, showNext]);

  const dismiss = useCallback(() => {
    setCurrentLeadId(null);
    setTimeout(showNext, 200);
  }, [showNext]);

  const markDone = useCallback(async () => {
    if (!currentLeadId) return;
    const leadId = currentLeadId;
    actedRef.current.add(leadId);
    queueRef.current = queueRef.current.filter((id) => id !== leadId);
    lastFiredRef.current.delete(leadId);
    setCurrentLeadId(null);
    try {
      await completeFollowUp.mutateAsync({ leadId });
    } catch {
      // swallow — popup already dismissed
    }
    await refetch();
    actedRef.current.delete(leadId);
    showNext();
  }, [currentLeadId, completeFollowUp, refetch, showNext]);

  const snooze = useCallback(async () => {
    if (!currentLeadId) return;
    const leadId = currentLeadId;
    actedRef.current.add(leadId);
    queueRef.current = queueRef.current.filter((id) => id !== leadId);
    setCurrentLeadId(null);
    try {
      await snoozeFollowUp.mutateAsync({ leadId });
    } catch {
      // swallow
    }
    await refetch();
    actedRef.current.delete(leadId);
    showNext();
  }, [currentLeadId, snoozeFollowUp, refetch, showNext]);

  const currentReminder = currentLeadId ? remindersById.get(currentLeadId) || null : null;

  const busy = completeFollowUp.isPending || snoozeFollowUp.isPending;

  return {
    currentReminder,
    settings,
    dismiss,
    markDone,
    snooze,
    busy,
  };
}
