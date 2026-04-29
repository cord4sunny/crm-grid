'use client';

import { useEffect, useMemo, useState } from 'react';
import { Modal, Button, DatePicker, TimePicker } from 'antd';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import toast from 'react-hot-toast';
import { useSetFollowUp, useClearFollowUp } from '@/hooks/useFollowUp';

dayjs.extend(relativeTime);

const FU_DEFAULTS = { beforeGapMinutes: 120, afterGapMinutes: 120, intervalMinutes: 15 };

function formatGap(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}

export default function FollowUpScheduler({ open, lead, teamId, settings, onClose }) {
  const setFollowUp = useSetFollowUp(teamId);
  const clearFollowUp = useClearFollowUp(teamId);

  const initial = useMemo(
    () => (lead?.followUp?.scheduledAt ? dayjs(lead.followUp.scheduledAt) : null),
    [lead]
  );
  const [value, setValue] = useState(initial);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setValue(initial);
      setError('');
    }
  }, [open, initial]);

  const stored = settings?.followUpReminder || {};
  const fu = {
    beforeGapMinutes: Number.isFinite(stored.beforeGapMinutes) ? stored.beforeGapMinutes : FU_DEFAULTS.beforeGapMinutes,
    afterGapMinutes: Number.isFinite(stored.afterGapMinutes) ? stored.afterGapMinutes : FU_DEFAULTS.afterGapMinutes,
    intervalMinutes: Number.isFinite(stored.intervalMinutes) ? stored.intervalMinutes : FU_DEFAULTS.intervalMinutes,
  };

  const presets = [
    { label: 'In 1 hour', build: () => dayjs().add(1, 'hour').second(0).millisecond(0) },
    { label: 'In 3 hours', build: () => dayjs().add(3, 'hour').second(0).millisecond(0) },
    { label: 'Tomorrow 9am', build: () => dayjs().add(1, 'day').hour(9).minute(0).second(0).millisecond(0) },
    { label: 'Next Monday', build: () => dayjs().day(8).hour(10).minute(0).second(0).millisecond(0) },
  ];

  const presetActive = (p) => {
    if (!value?.isValid()) return false;
    return Math.abs(p.build().valueOf() - value.valueOf()) < 60 * 1000;
  };

  const handleSave = async () => {
    setError('');
    if (!value || !value.isValid()) {
      setError('Pick a date and time');
      return;
    }
    if (value.valueOf() < Date.now() - 60 * 1000) {
      setError('Pick a time in the future');
      return;
    }
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      await setFollowUp.mutateAsync({
        leadId: lead._id,
        scheduledAt: value.toDate().toISOString(),
        scheduledTimezone: tz,
      });
      toast.success('Follow-up scheduled');
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to schedule');
    }
  };

  const handleClear = async () => {
    try {
      await clearFollowUp.mutateAsync({ leadId: lead._id });
      toast.success('Follow-up cleared');
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to clear');
    }
  };

  if (!lead) return null;

  return (
    <Modal
      open={open}
      onCancel={onClose}
      centered
      footer={null}
      width={460}
      title={
        <div style={{ fontSize: 15, fontWeight: 600 }}>
          Schedule follow-up
        </div>
      }
      zIndex={1900}
      styles={{
        mask: { background: 'rgba(15, 23, 42, 0.45)' },
        content: { borderRadius: 10, padding: 0 },
        header: { padding: '14px 20px', marginBottom: 0, borderBottom: '1px solid #f0f0f0' },
        body: { padding: '18px 20px' },
      }}
    >
      <div style={{ fontSize: 13, color: '#6b7280', marginBottom: 16 }}>
        {lead.title}
        {lead.companyName ? ` · ${lead.companyName}` : ''}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 }}>
        {presets.map((p) => {
          const active = presetActive(p);
          return (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setValue(p.build());
                setError('');
              }}
              style={{
                padding: '5px 11px',
                fontSize: 13,
                borderRadius: 6,
                border: `1px solid ${active ? '#4f46e5' : '#e5e7eb'}`,
                background: active ? '#eef2ff' : '#fff',
                color: active ? '#4f46e5' : '#374151',
                fontWeight: active ? 500 : 400,
                cursor: 'pointer',
                lineHeight: 1.5,
              }}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <DatePicker
          value={value}
          onChange={(v) => {
            if (!v) {
              setValue(null);
            } else {
              const merged = value?.isValid()
                ? v.hour(value.hour()).minute(value.minute())
                : v.hour(9).minute(0);
              setValue(merged.second(0).millisecond(0));
            }
            setError('');
          }}
          format="DD MMM YYYY"
          style={{ flex: 1.4 }}
          placeholder="Date"
          allowClear={false}
        />
        <TimePicker
          value={value}
          onChange={(v) => {
            if (!v) return;
            const base = value?.isValid() ? value : dayjs();
            setValue(base.hour(v.hour()).minute(v.minute()).second(0).millisecond(0));
            setError('');
          }}
          format="h:mm A"
          use12Hours
          minuteStep={5}
          style={{ flex: 1 }}
          placeholder="Time"
          allowClear={false}
        />
      </div>

      <div style={{ fontSize: 12, color: '#9ca3af', minHeight: 18 }}>
        {value?.isValid() ? (
          <>
            {value.format('ddd, D MMM h:mm A')} · {value.fromNow()} · reminders ±{formatGap(fu.beforeGapMinutes)}
          </>
        ) : (
          'Choose a preset or pick a date and time'
        )}
      </div>

      {error && (
        <div style={{ marginTop: 10, fontSize: 13, color: '#dc2626' }}>
          {error}
        </div>
      )}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          marginTop: 20,
          paddingTop: 14,
          borderTop: '1px solid #f0f0f0',
        }}
      >
        {lead.followUp?.status === 'pending' && (
          <Button
            danger
            type="text"
            onClick={handleClear}
            loading={clearFollowUp.isPending}
            size="small"
          >
            Clear follow-up
          </Button>
        )}
        <div style={{ flex: 1 }} />
        <Button onClick={onClose}>Cancel</Button>
        <Button
          type="primary"
          onClick={handleSave}
          loading={setFollowUp.isPending}
          disabled={!value?.isValid()}
        >
          Schedule
        </Button>
      </div>
    </Modal>
  );
}
