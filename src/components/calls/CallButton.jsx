'use client';

import React, { useState, useRef, useEffect } from 'react';
import { PhoneCall, Globe, Smartphone, X, Loader2 } from 'lucide-react';
import { useInitiateCall } from '@/hooks/useCallLogs';
import toast from 'react-hot-toast';
import BrowserCallWidget from './BrowserCallWidget';

export default function CallButton({ teamId, leadId, leadPhone, leadTitle, compact = false }) {
  const [open, setOpen] = useState(false);
  const [modalMode, setModalMode] = useState(null);
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('IN');
  const [browserCall, setBrowserCall] = useState(null);
  const ref = useRef(null);
  const initiateCall = useInitiateCall(teamId, leadId);

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const openModal = (mode) => {
    setModalMode(mode);
    setPhone(leadPhone || '');
    setOpen(false);
  };

  const closeModal = () => {
    setModalMode(null);
    setPhone('');
  };

  const handleCall = async () => {
    if (!phone.trim()) {
      toast.error('Enter a phone number');
      return;
    }
    try {
      const result = await initiateCall.mutateAsync({
        to: phone.trim(),
        mode: modalMode,
        defaultCountry: country,
      });
      if (modalMode === 'phone') {
        toast.success('Call started — your phone will ring shortly');
        closeModal();
      } else {
        setBrowserCall({
          callLogId: result.callLogId,
          to: result.to,
          leadTitle,
        });
        closeModal();
      }
    } catch (err) {
      toast.error(err.message || 'Failed to start call');
    }
  };

  return (
    <>
      <div className="relative" ref={ref}>
        {compact ? (
          <button
            onClick={() => setOpen((v) => !v)}
            title="Call lead"
            className="inline-flex items-center justify-center w-7 h-7 rounded-md text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors"
          >
            <PhoneCall size={14} />
          </button>
        ) : (
          <button
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors"
          >
            <PhoneCall size={16} />
            Call
          </button>
        )}
        {open && (
          <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg z-50 overflow-hidden">
            <button
              onClick={() => openModal('browser')}
              className="w-full flex items-center gap-3 px-4 py-3 text-sm text-left hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200"
            >
              <Globe size={16} className="text-indigo-600" />
              <div>
                <div className="font-semibold">Call via Browser</div>
                <div className="text-xs text-gray-400">Use your computer mic</div>
              </div>
            </button>
            {/* <button
              onClick={() => openModal('phone')}
              className="w-full flex items-center gap-3 px-4 py-3 text-sm text-left hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 border-t border-gray-100 dark:border-gray-700"
            >
              <Smartphone size={16} className="text-emerald-600" />
              <div>
                <div className="font-semibold">Call via My Phone</div>
                <div className="text-xs text-gray-400">Twilio calls you first</div>
              </div>
            </button> */}
          </div>
        )}
      </div>

      {modalMode && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-800">
              <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">
                {modalMode === 'browser' ? 'Call via Browser' : 'Call via My Phone'}
              </h3>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  Phone number
                </label>
                <input
                  autoFocus
                  type="tel"
                  className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                />
                <p className="text-xs text-gray-400">
                  You can edit the number before calling. The saved lead phone won&apos;t change.
                </p>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  Default country (if no + prefix)
                </label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2.5 text-sm text-gray-900 dark:text-gray-100 outline-none"
                >
                  <option value="IN">India (+91)</option>
                  <option value="US">United States (+1)</option>
                </select>
              </div>
            </div>
            <div className="px-5 py-4 border-t border-gray-100 dark:border-gray-800 flex justify-end gap-2">
              <button
                onClick={closeModal}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                Cancel
              </button>
              <button
                onClick={handleCall}
                disabled={initiateCall.isPending}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white"
              >
                {initiateCall.isPending ? <Loader2 size={14} className="animate-spin" /> : <PhoneCall size={14} />}
                Call
              </button>
            </div>
          </div>
        </div>
      )}

      {browserCall && (
        <BrowserCallWidget
          teamId={teamId}
          leadId={leadId}
          callLogId={browserCall.callLogId}
          to={browserCall.to}
          leadTitle={browserCall.leadTitle}
          onClose={() => setBrowserCall(null)}
        />
      )}
    </>
  );
}
