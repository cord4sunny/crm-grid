'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Shield, ArrowLeft, Loader2 } from 'lucide-react';
import { setAccessToken, getAccessToken } from '@/lib/api';

export function SuperAdminBanner() {
  const router = useRouter();
  const [orgName, setOrgName] = useState(null);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    const name = localStorage.getItem('superAdminSwitchedOrg');
    if (!name) return;

    // Verify current user is actually a super admin in switched mode
    const token = getAccessToken();
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        if (!payload.isSuperAdmin || !payload.switchedOrg) {
          // Not a super admin or not in switched mode — clean up stale localStorage
          localStorage.removeItem('superAdminSwitchedOrg');
          return;
        }
      } catch {
        localStorage.removeItem('superAdminSwitchedOrg');
        return;
      }
    }

    setOrgName(name);
  }, []);

  if (!orgName) return null;

  const handleSwitchBack = async () => {
    try {
      setSwitching(true);
      const res = await fetch('/api/super-admin/switch-back', {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to switch back');
      const data = await res.json();
      setAccessToken(data.accessToken);
      localStorage.removeItem('superAdminSwitchedOrg');
      router.push('/super-admin');
    } catch {
      setSwitching(false);
    }
  };

  return (
    <div
      className="flex items-center justify-between"
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 9999,
        padding: '0 20px',
        height: 44,
        background: 'linear-gradient(135deg, #7C3AED, #6D28D9)',
        borderBottom: '1px solid #8B5CF6',
        fontFamily: "'Inter', system-ui, sans-serif",
      }}
    >
      <div className="flex items-center gap-2">
        <Shield size={14} style={{ color: '#E9D5FF' }} />
        <span style={{ fontSize: 13, color: '#FFFFFF', fontWeight: 500 }}>
          Viewing as <strong>{orgName}</strong>
        </span>
        <span
          className="rounded-full"
          style={{
            fontSize: 10,
            padding: '2px 8px',
            background: '#FFFFFF20',
            color: '#E9D5FF',
            fontWeight: 500,
          }}
        >
          Super Admin Mode
        </span>
      </div>

      <button
        onClick={handleSwitchBack}
        disabled={switching}
        className="flex items-center gap-2 rounded-lg transition-all"
        style={{
          padding: '6px 14px',
          fontSize: 12,
          fontWeight: 500,
          background: '#FFFFFF18',
          color: '#FFFFFF',
          border: '1px solid #FFFFFF30',
          cursor: switching ? 'wait' : 'pointer',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = '#FFFFFF30';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = '#FFFFFF18';
        }}
      >
        {switching ? (
          <>
            <Loader2 size={13} className="animate-spin" />
            Switching back...
          </>
        ) : (
          <>
            <ArrowLeft size={13} />
            Back to Super Admin
          </>
        )}
      </button>
    </div>
  );
}
