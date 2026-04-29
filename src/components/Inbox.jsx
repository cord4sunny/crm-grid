'use client';

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';

// Styled tooltip wrapper — position="bottom" shows tooltip below the element
function Tooltip({ label, children, position = 'top' }) {
  const isBottom = position === 'bottom';
  return (
    <div className="relative group/tooltip">
      {children}
      <div className={cn(
        'pointer-events-none absolute left-1/2 -translate-x-1/2 z-50 opacity-0 group-hover/tooltip:opacity-100 transition-opacity duration-150 flex flex-col items-center',
        isBottom ? 'top-full mt-1.5' : 'bottom-full mb-1.5'
      )}>
        {isBottom && (
          <div className="w-2 h-2 bg-gray-900 dark:bg-gray-700 rotate-45 -mb-1" />
        )}
        <div className="bg-gray-900 dark:bg-gray-700 text-white text-[11px] font-semibold px-2.5 py-1 rounded-lg whitespace-nowrap shadow-lg">
          {label}
        </div>
        {!isBottom && (
          <div className="w-2 h-2 bg-gray-900 dark:bg-gray-700 rotate-45 -mt-1" />
        )}
      </div>
    </div>
  );
}

// Renders email body — HTML in sandboxed iframe, plain text as styled div
function EmailBody({ html, plain }) {
  const iframeRef = useRef(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    if (!html) { setLoading(false); return; }
    const iframe = iframeRef.current;
    if (!iframe) return;
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) return;

    // HTML emails carry their own styles/backgrounds — don't override them.
    // We only inject minimal layout resets so the email renders correctly inside the iframe.
    doc.open();
    doc.write(`<!DOCTYPE html><html><head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <style>
        * { box-sizing: border-box; }
        html, body { margin: 0; padding: 0; overflow-x: hidden; }
        body { padding: 24px 28px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 14px; line-height: 1.75; word-break: break-word; }
        img { max-width: 100%; height: auto; }
        table { max-width: 100% !important; border-collapse: collapse; }
      </style>
    </head><body>${html}</body></html>`);
    doc.close();

    const resize = () => {
      try { iframe.style.height = doc.body.scrollHeight + 'px'; } catch {}
    };
    iframe.onload = () => { resize(); setLoading(false); };
    setTimeout(resize, 50);
    setTimeout(resize, 300);
    setTimeout(resize, 800);
  }, [html]);

  if (html) {
    return (
      <div className="relative">
        {loading && (
          <div className="absolute inset-0 flex flex-col gap-3 p-6 bg-white dark:bg-gray-900 rounded-2xl z-10">
            <div className="h-3 w-3/4 bg-gray-100 dark:bg-gray-800 rounded-full animate-pulse" />
            <div className="h-3 w-full bg-gray-100 dark:bg-gray-800 rounded-full animate-pulse" />
            <div className="h-3 w-5/6 bg-gray-100 dark:bg-gray-800 rounded-full animate-pulse" />
            <div className="h-3 w-2/3 bg-gray-100 dark:bg-gray-800 rounded-full animate-pulse" />
            <div className="h-3 w-full bg-gray-100 dark:bg-gray-800 rounded-full animate-pulse" />
            <div className="h-3 w-4/5 bg-gray-100 dark:bg-gray-800 rounded-full animate-pulse" />
          </div>
        )}
        <iframe
          ref={iframeRef}
          sandbox="allow-same-origin allow-popups"
          className="w-full border-0 rounded-2xl"
          style={{ display: 'block', minHeight: '120px', background: '#ffffff', visibility: loading ? 'hidden' : 'visible' }}
          title="Email content"
        />
      </div>
    );
  }

  return (
    <div className="px-7 py-6 text-sm leading-relaxed text-gray-800 dark:text-gray-200 whitespace-pre-wrap font-normal">
      {plain || '(empty)'}
    </div>
  );
}

import {
  Mail, Send, FileText, SendHorizontal, Archive, Plus, Search,
  Star, Paperclip, Menu, Inbox as InboxIcon,
  Loader2, RefreshCw, Trash2, Reply, Forward, X, MailOpen, MailCheck,
  LogIn, CheckCircle2, AlertCircle, Unplug, ChevronDown,
  Download, Image as ImageIcon, FileArchive, FileSpreadsheet, FileVideo, FileAudio, FileCode
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { useEmails, useEmail, useComposeEmail, useMarkRead, useStar, useMoveCategory, useDeleteEmail, useSyncEmails } from '@/hooks/useEmails';
import { useEmailAccount, useConnectEmailAccount, useDisconnectEmailAccount } from '@/hooks/useEmailAccount';
import { useJobStatus } from '@/hooks/useJob';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';

function formatBytes(n) {
  if (!n) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function attachmentIcon(mime = '') {
  const m = mime.toLowerCase();
  if (m.startsWith('image/')) return ImageIcon;
  if (m.startsWith('video/')) return FileVideo;
  if (m.startsWith('audio/')) return FileAudio;
  if (m.includes('zip') || m.includes('compressed') || m.includes('tar') || m.includes('rar')) return FileArchive;
  if (m.includes('sheet') || m.includes('excel') || m.includes('csv')) return FileSpreadsheet;
  if (m.includes('json') || m.includes('xml') || m.includes('javascript') || m.includes('html')) return FileCode;
  return FileText;
}

// Auth-aware blob fetcher — Gmail attachments are behind JWT auth, so plain
// <img src> won't work. We fetch via apiFetch (which adds the Bearer header)
// and turn the response into an object URL.
async function fetchAttachmentBlob(teamId, emailId, att, { inline = false } = {}) {
  const params = new URLSearchParams({
    filename: att.filename || 'attachment',
    mime: att.mimeType || 'application/octet-stream',
  });
  if (inline) params.set('inline', '1');
  const res = await apiFetch(`/api/teams/${teamId}/emails/${emailId}/attachments/${att.attachmentId}?${params}`);
  if (!res.ok) throw new Error('Failed to fetch attachment');
  return res.blob();
}

// Image thumbnail tile — fetches the image blob then renders. Click opens full size in new tab.
function AttachmentImagePreview({ teamId, emailId, att }) {
  const [url, setUrl] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let revokeUrl = null;
    let cancelled = false;
    (async () => {
      try {
        const blob = await fetchAttachmentBlob(teamId, emailId, att, { inline: true });
        if (cancelled) return;
        revokeUrl = URL.createObjectURL(blob);
        setUrl(revokeUrl);
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => {
      cancelled = true;
      if (revokeUrl) URL.revokeObjectURL(revokeUrl);
    };
  }, [teamId, emailId, att.attachmentId]);

  if (error) {
    return (
      <div className="w-full h-32 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-400 text-xs">
        Failed to load
      </div>
    );
  }
  if (!url) {
    return (
      <div className="w-full h-32 rounded-lg bg-gray-100 dark:bg-gray-800 animate-pulse flex items-center justify-center">
        <Loader2 size={16} className="text-gray-400 animate-spin" />
      </div>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="block">
      <img
        src={url}
        alt={att.filename}
        className="w-full h-32 rounded-lg object-cover bg-gray-50 dark:bg-gray-800 ring-1 ring-gray-200 dark:ring-gray-700 hover:ring-indigo-300 dark:hover:ring-indigo-600 transition-all"
      />
    </a>
  );
}

// Single attachment card — image preview when applicable, otherwise icon + filename.
// Download button does an authed fetch -> blob -> anchor-trigger download.
function AttachmentCard({ teamId, emailId, att }) {
  const [downloading, setDownloading] = useState(false);
  const Icon = attachmentIcon(att.mimeType);
  const isImage = (att.mimeType || '').toLowerCase().startsWith('image/');

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const blob = await fetchAttachmentBlob(teamId, emailId, att);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = att.filename || 'attachment';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast.error(err.message || 'Failed to download attachment');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden hover:border-indigo-200 dark:hover:border-indigo-700 hover:bg-indigo-50/30 dark:hover:bg-indigo-900/10 transition-all">
      {isImage && att.attachmentId && (
        <div className="p-2 pb-0">
          <AttachmentImagePreview teamId={teamId} emailId={emailId} att={att} />
        </div>
      )}
      <div className="p-3 flex items-center gap-3">
        <div className={cn(
          'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
          isImage
            ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-500'
            : 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-500'
        )}>
          <Icon size={16} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-800 dark:text-gray-200 truncate" title={att.filename}>
            {att.filename}
          </p>
          <p className="text-[10px] text-gray-400 uppercase tracking-wide font-bold">
            {att.mimeType}{att.sizeBytes ? ` · ${formatBytes(att.sizeBytes)}` : ''}
          </p>
        </div>
        <button
          onClick={handleDownload}
          disabled={downloading || !att.attachmentId}
          className="p-2 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 dark:hover:text-indigo-400 transition-all disabled:opacity-40"
          title="Download"
        >
          {downloading ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
        </button>
      </div>
    </div>
  );
}

const CATEGORY_MAP = {
  Inbox: 'INBOX',
  Drafts: 'DRAFTS',
  Outbox: 'OUTBOX',
  Sent: 'SENT',
  Archive: 'ARCHIVE',
};

function formatEmailTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const now = new Date();
  const diff = now - d;
  const oneDay = 86400000;

  if (diff < oneDay && d.getDate() === now.getDate()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (diff < 2 * oneDay) return 'Yesterday';
  if (diff < 7 * oneDay) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function getInitials(name) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

const AVATAR_COLORS = [
  'from-violet-500 to-purple-600',
  'from-blue-500 to-indigo-600',
  'from-emerald-500 to-teal-600',
  'from-orange-500 to-amber-600',
  'from-pink-500 to-rose-600',
  'from-cyan-500 to-sky-600',
];

function getAvatarColor(str) {
  if (!str) return AVATAR_COLORS[0];
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Email chip input — Enter/comma confirms a chip; invalid emails shown in red like Gmail
function EmailChipInput({ label, chips, onChange, autoFocus, onRemoveField, placeholder }) {
  const [inputVal, setInputVal] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef(null);

  const addChip = useCallback((raw) => {
    const email = raw.trim().replace(/,+$/, '');
    if (!email) return;
    if (!chips.some(c => c.email === email)) {
      onChange([...chips, { email, valid: EMAIL_RE.test(email) }]);
    }
    setInputVal('');
  }, [chips, onChange]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addChip(inputVal);
    } else if (e.key === 'Backspace' && inputVal === '' && chips.length > 0) {
      onChange(chips.slice(0, -1));
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    if (inputVal.trim()) addChip(inputVal);
  };

  return (
    <div className="relative">
      <div
        className="flex flex-wrap items-center gap-1.5 cursor-text min-h-[32px]"
        onClick={() => inputRef.current?.focus()}
      >
        <span className="text-xs font-bold text-gray-400 dark:text-gray-500 w-10 shrink-0">{label}</span>
        {chips.map(({ email, valid }) => (
          <span
            key={email}
            className={cn(
              'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium border',
              valid
                ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-700/50'
                : 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 border-red-200 dark:border-red-700/50'
            )}
          >
            {email}
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onChange(chips.filter(c => c.email !== email)); }}
              className={cn(
                'transition-colors',
                valid
                  ? 'text-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-200'
                  : 'text-red-400 hover:text-red-600 dark:hover:text-red-200'
              )}
            >
              <X size={11} />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => setIsFocused(true)}
          onBlur={handleBlur}
          className="flex-1 min-w-[120px] text-sm text-gray-900 dark:text-gray-100 bg-transparent focus:outline-none placeholder-gray-300 dark:placeholder-gray-600"
          placeholder={chips.length === 0 ? (placeholder || `${label.toLowerCase()}@example.com`) : ''}
          autoFocus={autoFocus}
        />
        {onRemoveField && (
          <button
            type="button"
            onClick={onRemoveField}
            className="text-gray-300 dark:text-gray-600 hover:text-gray-500 dark:hover:text-gray-400 transition-colors shrink-0"
          >
            <X size={13} />
          </button>
        )}
      </div>
      {isFocused && EMAIL_RE.test(inputVal.trim()) && (
        <p className="absolute left-12 -bottom-4 text-[10px] text-gray-400 dark:text-gray-500 pointer-events-none">
          Press <kbd className="font-semibold text-gray-500 dark:text-gray-400">Enter</kbd> or <kbd className="font-semibold text-gray-500 dark:text-gray-400">,</kbd> to add
        </p>
      )}
    </div>
  );
}

export const Inbox = ({ teamId }) => {
  const [activeTab, setActiveTab] = useState('Inbox');
  const [selectedEmailId, setSelectedEmailId] = useState(null);
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [composeData, setComposeData] = useState({ subject: '', body: '' });
  const [toChips, setToChips] = useState([]);
  const [ccChips, setCcChips] = useState([]);
  const [bccChips, setBccChips] = useState([]);
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);
  const [composeMode, setComposeMode] = useState('new');
  const [syncJobId, setSyncJobId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery), 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const category = CATEGORY_MAP[activeTab];

  const { data: emailAccount, isLoading: isAccountLoading } = useEmailAccount();
  const connectAccount = useConnectEmailAccount();
  const disconnectAccount = useDisconnectEmailAccount();

  const { data: emailsData, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useEmails(teamId, category, debouncedSearch);
  const { data: selectedEmailDetail } = useEmail(teamId, selectedEmailId);
  const composeEmail = useComposeEmail(teamId);
  const markRead = useMarkRead(teamId);
  const starEmail = useStar(teamId);
  const moveCategory = useMoveCategory(teamId);
  const deleteEmail = useDeleteEmail(teamId);
  const syncEmails = useSyncEmails(teamId);
  const { data: syncJob } = useJobStatus(teamId, syncJobId, 'email-sync');

  const scrollSentinelRef = useRef(null);
  const observerRef = useRef(null);

  useEffect(() => {
    if (observerRef.current) observerRef.current.disconnect();
    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) fetchNextPage();
      },
      { threshold: 0.1 }
    );
    if (scrollSentinelRef.current) observerRef.current.observe(scrollSentinelRef.current);
    return () => observerRef.current?.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const emails = useMemo(() => {
    if (!emailsData?.pages) return [];
    return emailsData.pages.flatMap(p => p.emails);
  }, [emailsData]);

  const unreadCount = emailsData?.pages?.[0]?.unreadCount || 0;
  const selectedEmail = selectedEmailDetail || emails.find(e => (e._id || e.id) === selectedEmailId);

  const handleStarEmail = (e, emailId) => {
    e.stopPropagation();
    starEmail.mutate(emailId, { onError: (err) => toast.error(err.message || 'Failed to star email') });
  };

  const handleArchive = () => {
    if (!selectedEmailId) return;
    moveCategory.mutate({ emailId: selectedEmailId, category: 'ARCHIVE' }, { onSuccess: () => toast.success('Email archived'), onError: (err) => toast.error(err.message || 'Failed to archive') });
    setSelectedEmailId(null);
  };

  const handleDelete = () => {
    if (!selectedEmailId) return;
    deleteEmail.mutate(selectedEmailId, { onSuccess: () => toast.success('Email deleted'), onError: (err) => toast.error(err.message || 'Failed to delete email') });
    setSelectedEmailId(null);
  };

  const openReply = () => {
    if (!selectedEmail) return;
    setComposeMode('reply');
    const replyTo = selectedEmail.senderEmail || '';
    setToChips(replyTo ? [{ email: replyTo, valid: EMAIL_RE.test(replyTo) }] : []);
    setComposeData({
      subject: `Re: ${selectedEmail.subject || ''}`,
      body: `\n\n--- Original Message ---\nFrom: ${selectedEmail.senderName || selectedEmail.senderEmail || ''}\nDate: ${selectedEmail.sentAt ? new Date(selectedEmail.sentAt).toLocaleString() : ''}\n\n${selectedEmail.body || selectedEmail.preview || ''}`,
    });
    setCcChips([]);
    setBccChips([]);
    setIsComposeOpen(true);
  };

  const openForward = () => {
    if (!selectedEmail) return;
    setComposeMode('forward');
    setToChips([]);
    setComposeData({
      subject: `Fwd: ${selectedEmail.subject || ''}`,
      body: `\n\n--- Forwarded Message ---\nFrom: ${selectedEmail.senderName || selectedEmail.senderEmail || ''}\nDate: ${selectedEmail.sentAt ? new Date(selectedEmail.sentAt).toLocaleString() : ''}\nSubject: ${selectedEmail.subject || ''}\n\n${selectedEmail.body || selectedEmail.preview || ''}`,
    });
    setCcChips([]);
    setBccChips([]);
    setIsComposeOpen(true);
  };

  const handleSendEmail = () => {
    const validTo = toChips.filter(c => c.valid).map(c => c.email);
    if (validTo.length === 0 || !composeData.subject || !composeData.body) return;
    composeEmail.mutate(
      {
        ...composeData,
        to: validTo,
        cc: ccChips.filter(c => c.valid).map(c => c.email),
        bcc: bccChips.filter(c => c.valid).map(c => c.email),
      },
      {
        onSuccess: () => {
          setIsComposeOpen(false);
          setComposeData({ subject: '', body: '' });
          setToChips([]);
          setCcChips([]);
          setBccChips([]);
          setComposeMode('new');
          toast.success('Email sent');
        },
        onError: (err) => toast.error(err.message || 'Failed to send email'),
      }
    );
  };

  const handleSync = () => {
    syncEmails.mutate(undefined, {
      onSuccess: (data) => { setSyncJobId(data.jobId); toast.success('Syncing emails...'); },
      onError: (err) => toast.error(err.message || 'Sync failed'),
    });
  };

  const handleConnectGmail = () => {
    connectAccount.mutate(undefined, {
      onSuccess: (data) => { if (data.authUrl) window.location.href = data.authUrl; },
      onError: (err) => toast.error(err.message || 'Failed to connect Gmail'),
    });
  };

  const closeCompose = () => {
    setIsComposeOpen(false);
    setComposeMode('new');
    setShowCc(false);
    setShowBcc(false);
    setToChips([]);
    setCcChips([]);
    setBccChips([]);
  };

  const navItems = [
    { id: 'Inbox', icon: Mail, count: unreadCount || undefined },
    { id: 'Drafts', icon: FileText },
    { id: 'Outbox', icon: SendHorizontal },
    { id: 'Sent', icon: Send },
    { id: 'Archive', icon: Archive },
  ];

  const isConnected = emailAccount?.connected === true;
  const isSyncing = syncEmails.isPending || (syncJobId && syncJob && syncJob.status !== 'completed' && syncJob.status !== 'failed');

  return (
    <div className="flex bg-white dark:bg-gray-950" style={{ height: 'calc(100vh - 4rem)' }}>

      {/* ── Sidebar ── */}
      <aside className="w-64 shrink-0 flex flex-col border-r border-gray-100 dark:border-gray-800/60 bg-gray-50/50 dark:bg-gray-900/50">
        {/* Header */}
        <div className="px-5 py-5 flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-md shadow-indigo-200 dark:shadow-indigo-900/40">
            <Mail size={15} className="text-white" />
          </div>
          <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100 tracking-tight">Sales Inbox</h2>
        </div>

        <div className="px-3 flex flex-col flex-1 gap-1 pb-4">
          {/* Compose button */}
          <button
            onClick={() => { setComposeMode('new'); setToChips([]); setCcChips([]); setBccChips([]); setComposeData({ subject: '', body: '' }); setIsComposeOpen(true); }}
            className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white py-2.5 rounded-xl text-xs font-bold transition-all shadow-md shadow-indigo-200 dark:shadow-indigo-900/40 mb-2"
          >
            <Plus size={15} />
            Compose
          </button>

          {/* Sync / Connect */}
          {isConnected ? (
            <button
              onClick={handleSync}
              disabled={isSyncing}
              className="w-full flex items-center justify-center gap-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 py-2 rounded-xl text-xs font-semibold transition-all hover:bg-gray-50 dark:hover:bg-gray-700/60 mb-2 disabled:opacity-50"
            >
              <RefreshCw size={13} className={cn(isSyncing && 'animate-spin')} />
              {isSyncing ? 'Syncing...' : 'Sync Emails'}
            </button>
          ) : (
            <button
              onClick={handleConnectGmail}
              disabled={connectAccount.isPending || isAccountLoading}
              className="w-full flex items-center justify-center gap-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-indigo-600 dark:text-indigo-400 py-2 rounded-xl text-xs font-semibold transition-all hover:bg-indigo-50 dark:hover:bg-indigo-900/20 mb-2 disabled:opacity-50"
            >
              {connectAccount.isPending ? <Loader2 size={13} className="animate-spin" /> : <LogIn size={13} />}
              {connectAccount.isPending ? 'Connecting...' : 'Connect Gmail'}
            </button>
          )}

          {/* Nav items */}
          <nav className="flex-1 space-y-0.5 mt-1">
            {navItems.map(({ id, icon: Icon, count }) => (
              <button
                key={id}
                onClick={() => { setActiveTab(id); setSelectedEmailId(null); setSearchQuery(''); }}
                className={cn(
                  'w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-all',
                  activeTab === id
                    ? 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-semibold'
                    : 'text-gray-500 dark:text-gray-400 hover:bg-white dark:hover:bg-gray-800/60 hover:text-gray-900 dark:hover:text-gray-100 font-medium'
                )}
              >
                <div className="flex items-center gap-2.5">
                  <Icon size={16} />
                  <span>{id}</span>
                </div>
                {count ? (
                  <span className={cn(
                    'min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold flex items-center justify-center',
                    activeTab === id
                      ? 'bg-indigo-600 dark:bg-indigo-500 text-white'
                      : 'bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400'
                  )}>
                    {count > 99 ? '99+' : count}
                  </span>
                ) : null}
              </button>
            ))}
          </nav>

          {/* Account footer */}
          <div className="mt-auto pt-3 border-t border-gray-100 dark:border-gray-800">
            {isConnected ? (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2.5 px-1 py-1.5">
                  <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center shrink-0">
                    <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider leading-none mb-0.5">Connected</p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 font-medium truncate">{emailAccount?.email}</p>
                  </div>
                </div>
                <button
                  onClick={() => disconnectAccount.mutate(undefined, {
                    onSuccess: () => {
                      setSelectedEmailId(null);
                      toast.success('Account disconnected');
                    },
                    onError: (err) => toast.error(err.message || 'Failed to disconnect'),
                  })}
                  disabled={disconnectAccount.isPending}
                  className="w-full flex items-center justify-center gap-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700/50 text-red-600 dark:text-red-400 py-2 rounded-xl text-xs font-semibold transition-all hover:bg-red-100 dark:hover:bg-red-900/30 disabled:opacity-50"
                >
                  {disconnectAccount.isPending ? <Loader2 size={12} className="animate-spin" /> : <Unplug size={12} />}
                  {disconnectAccount.isPending ? 'Disconnecting...' : 'Disconnect'}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 px-1 py-1.5">
                <div className="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center shrink-0">
                  <AlertCircle size={13} className="text-amber-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[9px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider leading-none mb-0.5">Not Connected</p>
                  <p className="text-[11px] text-gray-400 dark:text-gray-500 font-medium truncate">Connect Gmail to use</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* ── Email List ── */}
      <div className="w-[360px] shrink-0 flex flex-col border-r border-gray-100 dark:border-gray-800/60 bg-white dark:bg-gray-950">
        {/* Search bar */}
        <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800/60">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500" size={14} />
            <input
              type="text"
              placeholder="Search emails..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-2 bg-gray-50 dark:bg-gray-800/60 border border-transparent dark:border-gray-700/50 rounded-xl text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500/30 transition-all font-medium"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Category header */}
        <div className="px-4 py-2.5 flex items-center justify-between">
          <span className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">{activeTab}</span>
          {unreadCount > 0 && (
            <span className="text-[10px] font-bold text-indigo-500 dark:text-indigo-400">{unreadCount} unread</span>
          )}
        </div>

        {/* Email list */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <Loader2 size={22} className="animate-spin text-indigo-400" />
              <p className="text-xs text-gray-400 dark:text-gray-500 font-medium">Loading emails...</p>
            </div>
          ) : emails.length > 0 ? (
            <div className="divide-y divide-gray-50 dark:divide-gray-800/60">
              {emails.map(email => {
                const emailId = email._id || email.id;
                const isSelected = selectedEmailId === emailId;
                const avatarColor = getAvatarColor(email.senderEmail || email.senderName);
                return (
                  <div
                    key={emailId}
                    onClick={() => setSelectedEmailId(emailId)}
                    className={cn(
                      'px-4 py-3.5 cursor-pointer transition-all duration-150 group relative',
                      isSelected
                        ? 'bg-indigo-50 dark:bg-indigo-500/10'
                        : 'hover:bg-gray-50/80 dark:hover:bg-gray-800/40'
                    )}
                  >
                    {/* Unread indicator */}
                    {!email.isRead && (
                      <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-8 bg-indigo-500 rounded-r-full" />
                    )}

                    <div className="flex items-start gap-3">
                      {/* Avatar */}
                      <div className={cn(
                        'w-9 h-9 rounded-xl flex items-center justify-center text-white text-xs font-bold shrink-0 bg-gradient-to-br shadow-sm',
                        avatarColor
                      )}>
                        {getInitials(email.senderName || email.senderEmail)}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-0.5">
                          <span className={cn(
                            'text-sm truncate max-w-[160px]',
                            !email.isRead ? 'font-bold text-gray-900 dark:text-gray-100' : 'font-medium text-gray-600 dark:text-gray-400'
                          )}>
                            {email.senderName || email.senderEmail || 'Unknown'}
                          </span>
                          <span className="text-[10px] text-gray-400 dark:text-gray-500 font-medium shrink-0 ml-2">
                            {formatEmailTime(email.sentAt || email.createdAt)}
                          </span>
                        </div>

                        <p className={cn(
                          'text-xs truncate mb-1',
                          !email.isRead ? 'text-gray-800 dark:text-gray-200 font-semibold' : 'text-gray-500 dark:text-gray-400 font-medium'
                        )}>
                          {email.subject || '(no subject)'}
                        </p>

                        <p className="text-[11px] text-gray-400 dark:text-gray-500 line-clamp-1 leading-relaxed font-normal">
                          {email.preview}
                        </p>

                        {/* Bottom row */}
                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex gap-1">
                            {email.labels?.slice(0, 2).map(l => (
                              <span key={l} className="px-1.5 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 rounded-md text-[9px] font-bold uppercase tracking-wide">
                                {l}
                              </span>
                            ))}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {email.hasAttachment && (
                              <Paperclip size={11} className="text-gray-300 dark:text-gray-600" />
                            )}
                            <button
                              onClick={(e) => handleStarEmail(e, emailId)}
                              className="opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <Star size={12} className={cn(
                                email.isStarred ? 'text-amber-400 fill-amber-400' : 'text-gray-300 dark:text-gray-600'
                              )} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={scrollSentinelRef} className="h-1" />
              {isFetchingNextPage && (
                <div className="flex items-center justify-center py-4">
                  <Loader2 size={14} className="animate-spin text-indigo-400" />
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
              <div className="w-14 h-14 rounded-2xl bg-gray-50 dark:bg-gray-800 flex items-center justify-center mb-3">
                <Mail size={24} className="text-gray-300 dark:text-gray-600" />
              </div>
              <p className="text-sm font-semibold text-gray-400 dark:text-gray-500">
                {debouncedSearch ? 'No results found' : 'No emails here'}
              </p>
              {debouncedSearch && (
                <button onClick={() => setSearchQuery('')} className="mt-2 text-xs text-indigo-500 font-semibold hover:underline">
                  Clear search
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Email Detail ── */}
      <div className="flex-1 flex flex-col min-w-0 bg-white dark:bg-gray-950">
        {selectedEmail ? (
          <>
            {/* Toolbar */}
            <div className="px-6 py-3 border-b border-gray-100 dark:border-gray-800/60 flex items-center justify-between bg-white dark:bg-gray-950 shrink-0">
              <div className="flex items-center gap-0.5">
                {[
                  { icon: Archive, label: 'Archive', action: handleArchive, pending: moveCategory.isPending },
                  { icon: selectedEmail.isStarred ? Star : Star, label: selectedEmail.isStarred ? 'Unstar' : 'Star', action: () => starEmail.mutate(selectedEmailId), pending: starEmail.isPending, starred: selectedEmail.isStarred },
                  { icon: selectedEmail.isRead ? MailOpen : MailCheck, label: selectedEmail.isRead ? 'Mark unread' : 'Mark read', action: () => markRead.mutate(selectedEmailId), pending: markRead.isPending },
                  { icon: Trash2, label: 'Delete', action: handleDelete, pending: deleteEmail.isPending, danger: true },
                ].map(({ icon: Icon, label, action, pending, starred, danger }) => (
                  <Tooltip key={label} label={label} position="bottom">
                    <button
                      onClick={action}
                      disabled={pending}
                      className={cn(
                        'p-2 rounded-lg transition-all disabled:opacity-40',
                        danger
                          ? 'text-gray-400 dark:text-gray-500 hover:bg-red-50 dark:hover:bg-red-900/20 hover:text-red-500 dark:hover:text-red-400'
                          : 'text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300'
                      )}
                    >
                      {pending ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Icon size={16} className={starred ? 'text-amber-400 fill-amber-400' : undefined} />
                      )}
                    </button>
                  </Tooltip>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={openReply}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-all"
                >
                  <Reply size={13} />
                  Reply
                </button>
                <button
                  onClick={openForward}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 rounded-lg transition-all shadow-sm shadow-indigo-200 dark:shadow-indigo-900/40"
                >
                  <Forward size={13} />
                  Forward
                </button>
              </div>
            </div>

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto">
              <div className="max-w-3xl mx-auto px-8 pt-8 pb-12">
                {/* Subject */}
                <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-50 leading-tight mb-5 tracking-tight">
                  {selectedEmail.subject || '(no subject)'}
                </h1>

                {/* Sender row */}
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      'w-10 h-10 rounded-xl flex items-center justify-center text-white text-sm font-bold bg-gradient-to-br shadow-md',
                      getAvatarColor(selectedEmail.senderEmail || selectedEmail.senderName)
                    )}>
                      {getInitials(selectedEmail.senderName || selectedEmail.senderEmail)}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                        {selectedEmail.senderName || selectedEmail.senderEmail || 'Unknown'}
                      </p>
                      <p className="text-xs text-indigo-500 dark:text-indigo-400 font-medium">
                        {selectedEmail.senderEmail}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-gray-400 dark:text-gray-500">
                      {selectedEmail.sentAt ? new Date(selectedEmail.sentAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                    </p>
                    {selectedEmail.recipientEmail && (
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">To: {selectedEmail.recipientEmail}</p>
                    )}
                  </div>
                </div>

                {/* Email body card — always white bg so HTML emails render as intended */}
                <div className="rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden bg-white shadow-sm">
                  {!selectedEmailDetail ? (
                    <div className="flex flex-col gap-3 p-6">
                      <div className="h-3 w-3/4 bg-gray-100 dark:bg-gray-800 rounded-full animate-pulse" />
                      <div className="h-3 w-full bg-gray-100 dark:bg-gray-800 rounded-full animate-pulse" />
                      <div className="h-3 w-5/6 bg-gray-100 dark:bg-gray-800 rounded-full animate-pulse" />
                      <div className="h-3 w-2/3 bg-gray-100 dark:bg-gray-800 rounded-full animate-pulse" />
                      <div className="h-3 w-full bg-gray-100 dark:bg-gray-800 rounded-full animate-pulse" />
                      <div className="h-3 w-4/5 bg-gray-100 dark:bg-gray-800 rounded-full animate-pulse" />
                    </div>
                  ) : (
                    <EmailBody
                      html={selectedEmailDetail.bodyHtml || ''}
                      plain={selectedEmailDetail.body || selectedEmailDetail.preview || ''}
                    />
                  )}
                </div>

                {/* Attachments — only show once we've loaded the full email detail */}
                {selectedEmailDetail?.attachments?.length > 0 && (
                  <div className="mt-5">
                    <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2.5">
                      {selectedEmailDetail.attachments.length} {selectedEmailDetail.attachments.length === 1 ? 'attachment' : 'attachments'}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {selectedEmailDetail.attachments.map((att, idx) => (
                        <AttachmentCard
                          key={att.attachmentId || idx}
                          teamId={teamId}
                          emailId={selectedEmailId}
                          att={att}
                        />
                      ))}
                    </div>
                  </div>
                )}
                {selectedEmail.hasAttachment && selectedEmailDetail && !selectedEmailDetail.attachments?.length && (
                  <div className="mt-5 p-3.5 border border-gray-100 dark:border-gray-800 rounded-xl flex items-center gap-3">
                    <div className="w-9 h-9 bg-gray-50 dark:bg-gray-800 text-gray-400 rounded-lg flex items-center justify-center">
                      <Paperclip size={16} />
                    </div>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400">No downloadable attachments found</p>
                  </div>
                )}

                {/* Quick reply */}
                <div className="mt-6 pt-5 border-t border-gray-100 dark:border-gray-800">
                  <button
                    onClick={openReply}
                    className="w-full p-4 border border-gray-200 dark:border-gray-700 rounded-xl text-left text-sm text-gray-400 dark:text-gray-500 font-medium hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-indigo-50/40 dark:hover:bg-indigo-900/10 transition-all"
                  >
                    Click to reply...
                  </button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gray-50 dark:bg-gray-800/60 flex items-center justify-center mb-4">
              <InboxIcon size={28} className="text-gray-300 dark:text-gray-600" />
            </div>
            <h3 className="text-base font-semibold text-gray-700 dark:text-gray-300 mb-1">No email selected</h3>
            <p className="text-sm text-gray-400 dark:text-gray-500 max-w-xs font-medium">
              Pick a message from the list to read it here.
            </p>
          </div>
        )}
      </div>

      {/* ── Compose Modal ── */}
      <AnimatePresence>
        {isComposeOpen && (
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.97 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="fixed bottom-0 right-10 w-[520px] bg-white dark:bg-gray-900 rounded-t-2xl shadow-2xl dark:shadow-black/60 border border-gray-200 dark:border-gray-700/60 z-[1000] overflow-hidden"
          >
            {/* Compose header */}
            <div className="px-5 py-3.5 bg-gray-900 dark:bg-gray-800 flex items-center justify-between">
              <span className="text-sm font-semibold text-gray-100">
                {composeMode === 'reply' ? 'Reply' : composeMode === 'forward' ? 'Forward' : 'New Message'}
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={closeCompose}
                  className="p-1.5 text-gray-400 hover:text-gray-200 hover:bg-white/10 rounded-lg transition-colors"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {/* Fields */}
            <div className="px-5 pt-4 pb-5 space-y-0">
              <div className="border-b border-gray-100 dark:border-gray-800 pt-2 pb-5">
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <EmailChipInput
                      label="To"
                      chips={toChips}
                      onChange={setToChips}
                      autoFocus={composeMode !== 'reply'}
                      placeholder="recipient@example.com"
                    />
                  </div>
                  <div className="flex items-center gap-1 shrink-0 pt-1">
                    {!showCc && (
                      <button
                        type="button"
                        onClick={() => setShowCc(true)}
                        className="text-[11px] font-bold text-gray-400 dark:text-gray-500 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors px-1"
                      >
                        CC
                      </button>
                    )}
                    {!showBcc && (
                      <button
                        type="button"
                        onClick={() => setShowBcc(true)}
                        className="text-[11px] font-bold text-gray-400 dark:text-gray-500 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors px-1"
                      >
                        BCC
                      </button>
                    )}
                  </div>
                </div>
              </div>
              {showCc && (
                <div className="border-b border-gray-100 dark:border-gray-800 pt-2 pb-5">
                  <EmailChipInput
                    label="CC"
                    chips={ccChips}
                    onChange={setCcChips}
                    autoFocus
                    onRemoveField={() => { setShowCc(false); setCcChips([]); }}
                  />
                </div>
              )}
              {showBcc && (
                <div className="border-b border-gray-100 dark:border-gray-800 pt-2 pb-5">
                  <EmailChipInput
                    label="BCC"
                    chips={bccChips}
                    onChange={setBccChips}
                    autoFocus={!showCc}
                    onRemoveField={() => { setShowBcc(false); setBccChips([]); }}
                  />
                </div>
              )}
              <div className="border-b border-gray-100 dark:border-gray-800 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-gray-400 dark:text-gray-500 w-10 shrink-0">Sub</span>
                  <input
                    type="text"
                    value={composeData.subject}
                    onChange={(e) => setComposeData(p => ({ ...p, subject: e.target.value }))}
                    className="flex-1 text-sm text-gray-900 dark:text-gray-100 bg-transparent focus:outline-none placeholder-gray-300 dark:placeholder-gray-600"
                    placeholder="Subject"
                  />
                </div>
              </div>
              <textarea
                rows={10}
                value={composeData.body}
                onChange={(e) => setComposeData(p => ({ ...p, body: e.target.value }))}
                className="w-full mt-3 text-sm text-gray-800 dark:text-gray-200 bg-transparent focus:outline-none resize-none placeholder-gray-300 dark:placeholder-gray-600 leading-relaxed"
                placeholder="Write your message..."
                autoFocus={composeMode === 'reply'}
              />

              {/* Compose footer */}
              <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-gray-800">
                <button
                  onClick={handleSendEmail}
                  disabled={composeEmail.isPending || toChips.filter(c => c.valid).length === 0 || !composeData.subject || !composeData.body}
                  className="flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-xl text-sm font-semibold shadow-md shadow-indigo-200 dark:shadow-indigo-900/30 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {composeEmail.isPending ? (
                    <><Loader2 size={14} className="animate-spin" />Sending...</>
                  ) : (
                    <><Send size={14} />Send</>
                  )}
                </button>
                <button onClick={closeCompose} className="text-xs font-semibold text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
                  Discard
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
