'use client';

import { Modal, Button, Space, Typography } from 'antd';
import { BellOutlined, ClockCircleOutlined, CheckOutlined, MoonOutlined } from '@ant-design/icons';

const { Text, Title } = Typography;

function formatTime(date) {
  return new Date(date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export default function ReminderPopup({
  reminder,
  settings,
  onSnooze,
  onMarkDone,
  busy,
}) {
  if (!reminder) return null;

  const scheduled = new Date(reminder.scheduledAt);
  const windowStart = new Date(scheduled.getTime() - settings.beforeGapMinutes * 60 * 1000);
  const windowEnd = new Date(scheduled.getTime() + settings.afterGapMinutes * 60 * 1000);

  return (
    <Modal
      open
      centered
      closable={false}
      maskClosable={false}
      keyboard={false}
      footer={null}
      width={440}
      zIndex={2000}
      styles={{
        mask: { backdropFilter: 'blur(6px)', background: 'rgba(15, 15, 30, 0.55)' },
        content: { padding: 0, borderRadius: 24, overflow: 'hidden' },
        body: { padding: 0 },
      }}
    >
      <div style={{ position: 'relative', padding: 28 }}>
        <div
          style={{
            position: 'absolute',
            top: -80,
            right: -80,
            width: 220,
            height: 220,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(99,102,241,0.35), rgba(139,92,246,0.25))',
            filter: 'blur(60px)',
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: -90,
            left: -60,
            width: 240,
            height: 240,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(236,72,153,0.22), rgba(251,191,36,0.18))',
            filter: 'blur(60px)',
            pointerEvents: 'none',
          }}
        />

        <Space direction="vertical" size={20} style={{ width: '100%', position: 'relative' }}>
          <Space align="center" size={16}>
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 16,
                background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 10px 24px -8px rgba(99,102,241,0.55)',
                fontSize: 24,
              }}
            >
              <BellOutlined />
            </div>
            <div style={{ minWidth: 0 }}>
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: 800,
                  letterSpacing: 2,
                  textTransform: 'uppercase',
                  color: '#6366f1',
                  display: 'block',
                }}
              >
                Follow-up Reminder
              </Text>
              <Title level={4} style={{ margin: 0, marginTop: 2 }} ellipsis>
                {reminder.leadName}
              </Title>
            </div>
          </Space>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 12,
              padding: 16,
              borderRadius: 16,
              background: 'rgba(243, 244, 246, 0.7)',
              border: '1px solid rgba(229, 231, 235, 0.8)',
            }}
          >
            <div>
              <Text
                style={{
                  fontSize: 9,
                  fontWeight: 800,
                  letterSpacing: 2,
                  textTransform: 'uppercase',
                  color: '#9ca3af',
                  display: 'block',
                  marginBottom: 4,
                }}
              >
                Scheduled
              </Text>
              <Space size={6}>
                <ClockCircleOutlined style={{ color: '#6366f1', fontSize: 13 }} />
                <Text strong style={{ fontSize: 14 }}>
                  {formatTime(scheduled)}
                </Text>
              </Space>
            </div>
            <div>
              <Text
                style={{
                  fontSize: 9,
                  fontWeight: 800,
                  letterSpacing: 2,
                  textTransform: 'uppercase',
                  color: '#9ca3af',
                  display: 'block',
                  marginBottom: 4,
                }}
              >
                Window
              </Text>
              <Text style={{ fontSize: 14 }}>
                {formatTime(windowStart)} – {formatTime(windowEnd)}
              </Text>
            </div>
          </div>

          <Text type="secondary" style={{ fontSize: 12, textAlign: 'center', display: 'block' }}>
            Snooze or mark this follow-up as done to continue.
          </Text>

          <Space style={{ width: '100%', justifyContent: 'stretch' }} size={12}>
            <Button
              size="large"
              icon={<MoonOutlined />}
              onClick={onSnooze}
              disabled={busy}
              style={{ flex: 1, minWidth: 160, borderRadius: 14, height: 46, fontWeight: 700 }}
            >
              Snooze
            </Button>
            <Button
              type="primary"
              size="large"
              icon={<CheckOutlined />}
              onClick={onMarkDone}
              disabled={busy}
              style={{
                flex: 1,
                minWidth: 160,
                borderRadius: 14,
                height: 46,
                fontWeight: 700,
                background: 'linear-gradient(90deg, #4f46e5, #7c3aed)',
                border: 'none',
                boxShadow: '0 8px 20px -6px rgba(99,102,241,0.55)',
              }}
            >
              Mark Done
            </Button>
          </Space>
        </Space>
      </div>
    </Modal>
  );
}
