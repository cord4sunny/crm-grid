'use client';

import { useReminderEngine } from '@/hooks/useReminderEngine';
import ReminderPopup from './ReminderPopup';

export default function ReminderOverlay({ teamId }) {
  const { currentReminder, settings, markDone, snooze, busy } = useReminderEngine(teamId);

  if (!currentReminder) return null;

  return (
    <ReminderPopup
      reminder={currentReminder}
      settings={settings}
      onSnooze={snooze}
      onMarkDone={markDone}
      busy={busy}
    />
  );
}
