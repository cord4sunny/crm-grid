import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { createPortal } from 'react-dom';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { Plus, Trash2, GripVertical, ChevronRight, ChevronDown, TrendingUp, TrendingDown, Users, DollarSign, Target, Calendar, Clock, ArrowUpRight, Inbox, Database, MessageSquare, Bot, Layout, LayoutList, Search, Linkedin, X, Tag, Filter, MoreHorizontal, Info, AlertTriangle, Upload, UserPlus, FileText, User, CheckCircle, XCircle, Paperclip, Receipt, History, Settings as SettingsIcon, Activity as ActivityIcon, Mail, PhoneCall, MoreVertical, Globe, Smartphone, Loader2, Download, Copy, Shield, Link, FolderKanban, Edit3, Eye, EyeOff, Pencil, Bell, Timer, Play, Send } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar, Legend
} from 'recharts';
import { useLeads, useLeadsPaged, useLead, useCreateLead, useUpdateLead, useDeleteLead, useSearchLeads, useBulkImportLeads, useMarkLeadStatus, useBulkAssignLeads, useBulkDeleteLeads, useLeadFilterOptions } from '@/hooks/useLeads';
import { useJobStatus } from '@/hooks/useJob';
import { usePipelines, useCreatePipeline, useUpdatePipeline, useDeletePipeline, useMoveLead, useAddStage, useUpdateStage, useDeleteStage } from '@/hooks/usePipelines';
import { useActivities, usePaginatedActivities } from '@/hooks/useActivities';
import { useTeamSettings, useUpdateTeamSettings, useTeamMembers, useTeam, useUpdateTeam } from '@/hooks/useTeams';
import { useOrg, useUpdateOrg } from '@/hooks/useOrg';
import { useOrgMembers, useOrgMembersPaged, usePendingInvites, useInviteMember, useRemoveMember, useChangeMemberRole, useAddMember, useChangeMemberPassword } from '@/hooks/useOrgMembers';
import { useAuth } from '@/hooks/useAuth';
import { useLeadEmailAccount, useConnectLeadEmailAccount, useDisconnectLeadEmailAccount } from '@/hooks/useLeadEmailAccount';
import { useKeyContacts, useAddKeyContact, useUpdateKeyContact, useRemoveKeyContact } from '@/hooks/useKeyContacts';
import { useLeadEmails, useLeadEmailDetail, useComposeLeadEmail } from '@/hooks/useLeadEmails';
import { useLeadDocuments, useUploadLeadDocument, useDeleteLeadDocument, getDocumentDownloadUrl } from '@/hooks/useLeadDocuments';
import { useLeadMilestones, useCreateLeadMilestone, useUpdateLeadMilestone, useDeleteLeadMilestone } from '@/hooks/useLeadMilestones';
import { useLeadTimeline, useCreateLeadTimelineEntry, useUpdateLeadTimelineEntry, useDeleteLeadTimelineEntry } from '@/hooks/useLeadTimeline';
import { useCustomRoles, useCreateCustomRole, useDeleteCustomRole } from '@/hooks/useCustomRoles';
import { useProjectsPaged, useCreateProject, useUpdateProject, useDeleteProject } from '@/hooks/useProjects';
import { useMe, useUpdateProfile, useUpdatePreferences, useChangePassword } from '@/hooks/useUser';
import { apiFetch } from '@/lib/api';
import FollowUpScheduler from '@/components/follow-up/FollowUpScheduler';
import CallButton from '@/components/calls/CallButton';
import CallsTab, { RecordingPlayer } from '@/components/calls/CallsTab';
import { Select, Pagination, DatePicker, Tooltip as AntTooltip } from 'antd';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';

const TWILIO_HIDDEN_ORG_IDS = new Set(['69cb65e99860f9d640dedf0a']);
const useHideTwilio = () => {
  const { data: orgData } = useOrg();
  const orgId = String(orgData?.id || orgData?._id || '');
  return TWILIO_HIDDEN_ORG_IDS.has(orgId);
};

export const Leads = ({ teamId, projectId, openLeadId, onOpenLeadConsumed }) => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN' || user?.teams?.find(t => t.id === teamId)?.role === 'ADMIN';
  const hideTwilio = useHideTwilio();
  const [showBanner, setShowBanner] = useState(true);
  const [isAddDrawerOpen, setIsAddDrawerOpen] = useState(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [isFileImportModalOpen, setIsFileImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importPreview, setImportPreview] = useState(null);
  const [importError, setImportError] = useState('');
  const [fileImportJobId, setFileImportJobId] = useState(null);
  const [isCheckingDuplicates, setIsCheckingDuplicates] = useState(false);
  const fileInputRef = useRef(null);
  const [isPipelineModalOpen, setIsPipelineModalOpen] = useState(false);
  const [selectedLeadForPipeline, setSelectedLeadForPipeline] = useState(null);
  const [selectedLeadForDetail, setSelectedLeadForDetail] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [bulkJobId, setBulkJobId] = useState(null);
  const [addingToPipelineId, setAddingToPipelineId] = useState(null);
  // Bulk add-to-pipeline state
  const [isBulkPipelineModalOpen, setIsBulkPipelineModalOpen] = useState(false);
  const [bulkPipelineId, setBulkPipelineId] = useState(null);
  const [bulkStageId, setBulkStageId] = useState(null);
  const [isBulkAddingToPipeline, setIsBulkAddingToPipeline] = useState(false);
  const [bulkAddResult, setBulkAddResult] = useState(null); // { added, skipped, failed }
  const searchTimeoutRef = useRef(null);
  const [selectedLabel, setSelectedLabel] = useState(null);
  const [selectedOwner, setSelectedOwner] = useState(null);
  const [labelDropdownOpen, setLabelDropdownOpen] = useState(false);
  const [ownerDropdownOpen, setOwnerDropdownOpen] = useState(false);
  const labelDropdownRef = useRef(null);
  const ownerDropdownRef = useRef(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedLeadIds, setSelectedLeadIds] = useState(new Set());
  const [bulkAssignMemberId, setBulkAssignMemberId] = useState(null);
  const [dateRange, setDateRange] = useState(null);
  const dateDropdownRef = useRef(null);
  const [dateDropdownOpen, setDateDropdownOpen] = useState(false);
  const [selectedSource, setSelectedSource] = useState(null);
  const [sourceDropdownOpen, setSourceDropdownOpen] = useState(false);
  const sourceDropdownRef = useRef(null);
  const PAGE_SIZE = 10;

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e) => {
      if (labelDropdownRef.current && !labelDropdownRef.current.contains(e.target)) setLabelDropdownOpen(false);
      if (ownerDropdownRef.current && !ownerDropdownRef.current.contains(e.target)) setOwnerDropdownOpen(false);
      if (dateDropdownRef.current && !dateDropdownRef.current.contains(e.target) && !e.target.closest('[class*="ant-picker"]')) setDateDropdownOpen(false);
      if (sourceDropdownRef.current && !sourceDropdownRef.current.contains(e.target)) setSourceDropdownOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Open lead sidebar when navigated from notification
  useEffect(() => {
    if (!openLeadId || !teamId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch(`/api/teams/${teamId}/leads/${openLeadId}`);
        if (!res.ok) throw new Error('Failed to fetch lead');
        const lead = await res.json();
        if (!cancelled) {
          setSelectedLeadForDetail(lead);
          onOpenLeadConsumed?.();
        }
      } catch {
        if (!cancelled) onOpenLeadConsumed?.();
      }
    })();
    return () => { cancelled = true; };
  }, [openLeadId, teamId]);

  const queryClient = useQueryClient();

  // Fetch pipelines and settings for this team
  const { data: pipelines = [] } = usePipelines(teamId, projectId);
  const { data: teamSettings } = useTeamSettings(teamId);
  const settings = teamSettings || { autoAddToPipeline: false };
  const { data: teamMembers = [] } = useTeamMembers(teamId);
  const memberMap = useMemo(() => {
    const map = {};
    teamMembers.forEach(m => {
      const uid = (m.userId?._id || m.userId)?.toString();
      if (uid) map[uid] = m;
    });
    return map;
  }, [teamMembers]);

  // TanStack Query hooks
  const leadsFilters = useMemo(() => {
    const f = {};
    if (selectedLabel) f.label = selectedLabel;
    if (selectedOwner) f.owner = selectedOwner;
    if (selectedSource) f.source = selectedSource;
    if (dateRange && dateRange[0] && dateRange[1]) {
      f.dateFrom = dateRange[0].startOf('day').toISOString();
      f.dateTo = dateRange[1].endOf('day').toISOString();
    }
    return f;
  }, [selectedLabel, selectedOwner, selectedSource, dateRange]);

  // Reset to page 1 when filters change
  useEffect(() => { setCurrentPage(1); }, [selectedLabel, selectedOwner, selectedSource, dateRange]);

  const { data: leadsData, isLoading: isLoadingLeads, isFetching: isFetchingLeads, isPlaceholderData } = useLeadsPaged(teamId, leadsFilters, currentPage, PAGE_SIZE, projectId);
  const { data: searchResults } = useSearchLeads(teamId, searchQuery);
  const createLead = useCreateLead(teamId);
  const updateLead = useUpdateLead(teamId);
  const deleteLead = useDeleteLead(teamId);
  const bulkImport = useBulkImportLeads(teamId);
  const markLeadStatus = useMarkLeadStatus(teamId);
  const bulkAssign = useBulkAssignLeads(teamId);
  const bulkDelete = useBulkDeleteLeads(teamId);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const { data: jobStatus } = useJobStatus(teamId, bulkJobId);
  const { data: fileJobStatus } = useJobStatus(teamId, fileImportJobId);

  // Refetch leads when bulk import job completes
  useEffect(() => {
    if (fileJobStatus?.status === 'completed') {
      queryClient.invalidateQueries({ queryKey: ['leads', teamId] });
      queryClient.invalidateQueries({ queryKey: ['leads-paged', teamId] });
    }
  }, [fileJobStatus?.status, queryClient, teamId]);

  const leads = useMemo(() => {
    if (searchQuery && searchResults) return searchResults;
    return leadsData?.leads || [];
  }, [leadsData, searchQuery, searchResults]);

  const totalLeads = leadsData?.total || 0;

  // Fetch all unique labels and sources (independent of current filters)
  const { data: filterOptions } = useLeadFilterOptions(teamId, projectId);
  const allLabels = filterOptions?.labels || [];
  const allSources = filterOptions?.sources || [];

  // Clear selection when page/filters change
  useEffect(() => { setSelectedLeadIds(new Set()); }, [currentPage, selectedLabel, selectedOwner, selectedSource, dateRange, searchQuery]);

  const toggleLeadSelection = useCallback((leadId) => {
    setSelectedLeadIds(prev => {
      const next = new Set(prev);
      if (next.has(leadId)) next.delete(leadId);
      else next.add(leadId);
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback(() => {
    if (selectedLeadIds.size === leads.length) {
      setSelectedLeadIds(new Set());
    } else {
      setSelectedLeadIds(new Set(leads.map(l => l._id || l.id)));
    }
  }, [leads, selectedLeadIds.size]);

  const handleBulkAssign = useCallback(() => {
    if (!bulkAssignMemberId || selectedLeadIds.size === 0) return;
    bulkAssign.mutate(
      { leadIds: Array.from(selectedLeadIds), ownerId: bulkAssignMemberId },
      {
        onSuccess: (data) => {
          toast.success(`Assigned ${data.modifiedCount} lead(s) successfully`);
          setSelectedLeadIds(new Set());
          setBulkAssignMemberId(null);
        },
        onError: (err) => toast.error(err.message || 'Failed to assign leads'),
      }
    );
  }, [bulkAssignMemberId, selectedLeadIds, bulkAssign]);

  const handleBulkDelete = useCallback(() => {
    if (selectedLeadIds.size === 0) return;
    bulkDelete.mutate(
      { leadIds: Array.from(selectedLeadIds) },
      {
        onSuccess: (data) => {
          toast.success(`Deleted ${data.deletedCount} lead(s) successfully`);
          setSelectedLeadIds(new Set());
          setShowBulkDeleteConfirm(false);
        },
        onError: (err) => toast.error(err.message || 'Failed to delete leads'),
      }
    );
  }, [selectedLeadIds, bulkDelete]);

  // Format value for display
  const formatValue = useCallback((value) => {
    if (!value && value !== 0) return '-';
    if (typeof value === 'string') return value.startsWith('$') ? value : `$${value}`;
    return `$${value.toLocaleString()}`;
  }, []);

  // Format date for display
  const formatDate = useCallback((dateStr) => {
    if (!dateStr) return '-';
    try {
      return new Date(dateStr).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch { return dateStr; }
  }, []);

  const handleUpdateLead = useCallback((updatedLead) => {
    const leadId = updatedLead._id || updatedLead.id;
    updateLead.mutate({ leadId, data: updatedLead }, {
      onSuccess: (result) => { setSelectedLeadForDetail(result); toast.success('Lead updated'); },
      onError: (err) => toast.error(err.message || 'Failed to update lead'),
    });
  }, [updateLead]);

  const handleMarkLeadStatus = useCallback(({ leadId, status, lostReason }) => {
    markLeadStatus.mutate({ leadId, status, lostReason }, {
      onSuccess: () => { setSelectedLeadForDetail(null); toast.success(`Lead marked as ${status}`); },
      onError: (err) => toast.error(err.message || 'Failed to update lead status'),
    });
  }, [markLeadStatus]);

  // Single Lead Form State — owner defaults to the current user (whoever is adding the lead)
  const [formData, setFormData] = useState({
    title: '',
    email: '',
    phone: '',
    comments: '',
    website: '',
    nextActivity: '',
    labels: [],
    source: 'Manually created',
    ownerId: user?.id || '',
    value: ''
  });

  // Pre-fill owner once the auth user loads (form state is created before user hydrates)
  useEffect(() => {
    if (user?.id && !formData.ownerId) {
      setFormData(prev => ({ ...prev, ownerId: user.id }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const [bulkLeadsText, setBulkLeadsText] = useState('');
  const [customSources, setCustomSources] = useState([]);
  const [showCustomSourceModal, setShowCustomSourceModal] = useState(false);
  const [customSourceInput, setCustomSourceInput] = useState('');

  const isValidEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());

  const handleAddLead = () => {
    if (!formData.title.trim()) {
      toast.error('Lead title / company is required');
      return;
    }
    if (!isValidEmail(formData.email)) {
      toast.error('A valid email is required');
      return;
    }
    const valueNum = formData.value ? parseFloat(formData.value.replace(/[,$]/g, '')) : undefined;
    createLead.mutate({
      title: formData.title,
      email: formData.email || undefined,
      phone: formData.phone || undefined,
      website: formData.website || undefined,
      nextActivity: formData.nextActivity || undefined,
      comments: formData.comments || undefined,
      labels: formData.labels,
      source: formData.source,
      value: isNaN(valueNum) ? undefined : valueNum,
      ownerId: formData.ownerId || undefined,
      projectId: projectId || undefined,
    }, {
      onSuccess: () => {
        setFormData({
          title: '',
          email: '',
          phone: '',
          comments: '',
          website: '',
          nextActivity: '',
          labels: [],
          source: 'Manually created',
          ownerId: user?.id || '',
          value: ''
        });
        setIsAddDrawerOpen(false);
        toast.success('Lead created');
      },
      onError: (err) => toast.error(err.message || 'Failed to create lead'),
    });
  };

  const handleBulkAdd = () => {
    const lines = bulkLeadsText.split('\n').filter(line => line.trim());
    const parsedLeads = [];
    const invalidLines = [];
    lines.forEach((line, idx) => {
      const parts = line.split(',').map(p => p.trim());
      const title = parts[0] || '';
      const email = parts[1] || '';
      if (!title || !isValidEmail(email)) {
        invalidLines.push(idx + 1);
        return;
      }
      parsedLeads.push({
        title,
        email,
        nextActivity: parts[2] || undefined,
        labels: parts[3] ? parts[3].split(';').map(l => l.trim()) : [],
        source: parts[4] || 'Bulk imported',
        owner: parts[5] || undefined,
        value: parts[6] ? parseFloat(parts[6].replace(/[,$]/g, '')) : undefined,
      });
    });
    if (invalidLines.length > 0) {
      toast.error(`Title and valid email are required. Fix line${invalidLines.length > 1 ? 's' : ''} ${invalidLines.join(', ')}.`);
      return;
    }
    if (parsedLeads.length === 0) {
      toast.error('Add at least one lead with a title and email');
      return;
    }
    bulkImport.mutate(parsedLeads, {
      onSuccess: (result) => {
        setBulkJobId(result.jobId);
        setBulkLeadsText('');
        if (result.skippedDuplicates > 0) {
          toast.success(`Bulk import started — ${result.total} queued, ${result.skippedDuplicates} skipped (duplicate email)`);
        } else {
          toast.success('Bulk import started');
        }
      },
      onError: (err) => toast.error(err.message || 'Bulk import failed'),
    });
  };

  // --- File Import Handlers ---
  const IMPORT_COLUMNS = ['Title', 'Email', 'Phone', 'Website', 'Value', 'Source', 'Next Activity', 'Labels'];

  const handleDownloadTemplate = () => {
    const XLSX = require('xlsx');
    const sampleData = [
      { Title: 'Acme Corp', Email: 'john@acme.com', Phone: '+919876543210', Website: 'https://acme.com', Value: 5000, Source: 'Website', 'Next Activity': 'Call on Monday', Labels: 'Hot;Enterprise' },
      { Title: 'Globex Inc', Email: 'jane@globex.com', Phone: '', Website: '', Value: 12000, Source: 'LinkedIn', 'Next Activity': 'Send proposal', Labels: 'Warm' },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData, { header: IMPORT_COLUMNS });
    ws['!cols'] = IMPORT_COLUMNS.map(() => ({ wch: 20 }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Leads');
    XLSX.writeFile(wb, 'leads_import_template.xlsx');
  };

  const handleFileDrop = useCallback((e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0] || e.target?.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    if (!['csv', 'xls', 'xlsx'].includes(ext)) {
      setImportError('Only .csv, .xls, or .xlsx files are supported.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setImportError('File too large. Max 5MB.');
      return;
    }
    setImportError('');
    setImportFile(file);
    parseImportFile(file);
  }, []);

  const parseImportFile = (file) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const XLSX = require('xlsx');
        const wb = XLSX.read(e.target.result, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
        if (rows.length === 0) {
          setImportError('File is empty or has no data rows.');
          return;
        }
        if (rows.length > 1000) {
          setImportError('Max 1000 leads per import. Your file has ' + rows.length + ' rows.');
          return;
        }
        // Map to lead format
        const mapped = rows.map(row => ({
          title: String(row['Title'] || row['title'] || row['Company'] || row['Name'] || '').trim(),
          email: String(row['Email'] || row['email'] || '').trim(),
          phone: String(row['Phone'] || row['phone'] || '').trim(),
          website: String(row['Website'] || row['website'] || '').trim(),
          value: parseFloat(String(row['Value'] || row['value'] || row['Deal Value'] || '0').replace(/[,$]/g, '')) || undefined,
          source: String(row['Source'] || row['source'] || 'File imported').trim(),
          nextActivity: String(row['Next Activity'] || row['next_activity'] || row['Activity'] || '').trim(),
          labels: String(row['Labels'] || row['labels'] || row['Tags'] || '').split(';').map(l => l.trim()).filter(Boolean),
        }));
        const missingTitleRows = [];
        const invalidEmailRows = [];
        mapped.forEach((r, i) => {
          const rowNum = i + 2; // +2 accounts for header row + 1-based
          if (!r.title) missingTitleRows.push(rowNum);
          else if (!isValidEmail(r.email)) invalidEmailRows.push(rowNum);
        });
        if (missingTitleRows.length > 0 || invalidEmailRows.length > 0) {
          const parts = [];
          if (missingTitleRows.length > 0) {
            parts.push(`Missing Title on row${missingTitleRows.length > 1 ? 's' : ''} ${missingTitleRows.slice(0, 10).join(', ')}${missingTitleRows.length > 10 ? '…' : ''}`);
          }
          if (invalidEmailRows.length > 0) {
            parts.push(`Missing or invalid Email on row${invalidEmailRows.length > 1 ? 's' : ''} ${invalidEmailRows.slice(0, 10).join(', ')}${invalidEmailRows.length > 10 ? '…' : ''}`);
          }
          setImportError(`Title and Email are required for every row. ${parts.join('. ')}.`);
          setImportPreview(null);
          return;
        }

        // Flag within-file duplicates (first occurrence wins)
        const seen = new Set();
        mapped.forEach((r) => {
          const key = String(r.email || '').toLowerCase().trim();
          if (!key) return;
          if (seen.has(key)) r._duplicateReason = 'in-file';
          else seen.add(key);
        });

        // Check which emails already exist in the DB
        setIsCheckingDuplicates(true);
        setImportPreview(mapped);
        setImportError('');
        try {
          const uniqueEmails = Array.from(seen);
          if (uniqueEmails.length > 0) {
            const res = await apiFetch(`/api/teams/${teamId}/leads/check-duplicates`, {
              method: 'POST',
              body: JSON.stringify({ emails: uniqueEmails }),
            });
            if (res.ok) {
              const { existing } = await res.json();
              const existingSet = new Set((existing || []).map((x) => String(x).toLowerCase().trim()));
              const withDbFlags = mapped.map((r) => {
                if (r._duplicateReason) return r;
                const key = String(r.email || '').toLowerCase().trim();
                if (key && existingSet.has(key)) return { ...r, _duplicateReason: 'in-db' };
                return r;
              });
              setImportPreview(withDbFlags);
            }
          }
        } catch {
          // Non-fatal: server-side check will still catch duplicates on submit
        } finally {
          setIsCheckingDuplicates(false);
        }
      } catch (err) {
        setImportError('Failed to parse file: ' + err.message);
        setIsCheckingDuplicates(false);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleFileImport = () => {
    if (!importPreview?.length) return;
    const importableLeads = importPreview
      .filter((r) => !r._duplicateReason)
      .map(({ _duplicateReason, ...rest }) => rest);
    if (importableLeads.length === 0) {
      toast.error('No new leads to import — every row is a duplicate.');
      return;
    }
    bulkImport.mutate({ leads: importableLeads, projectId }, {
      onSuccess: (result) => {
        setFileImportJobId(result.jobId);
        if (result.skippedDuplicates > 0) {
          toast.success(`Import started — ${result.total} queued, ${result.skippedDuplicates} skipped (duplicate email)`);
        } else {
          toast.success(`Import started — ${result.total} leads queued`);
        }
      },
      onError: (err) => toast.error(err.message || 'Import failed'),
    });
  };

  const resetFileImport = () => {
    setImportFile(null);
    setImportPreview(null);
    setImportError('');
    setFileImportJobId(null);
    setIsFileImportModalOpen(false);
  };

  // Track leads added to pipeline optimistically (before refetch completes)
  const [pipelineLeadIds, setPipelineLeadIds] = useState(new Set());

  // Sync pipelineLeadIds from fetched pipelines data
  const pipelineLeadIdsFromServer = useMemo(() => {
    const ids = new Set();
    (pipelines || []).forEach(p =>
      p.stages?.forEach(s =>
        s.leads?.forEach(l => {
          const id = (l._id || l.leadId || l.id)?.toString();
          if (id) ids.add(id);
        })
      )
    );
    return ids;
  }, [pipelines]);

  const isLeadInPipeline = (leadId) => {
    const id = leadId?.toString();
    return pipelineLeadIdsFromServer.has(id) || pipelineLeadIds.has(id);
  };

  const handleAddToPipeline = async (pipelineId) => {
    if (!selectedLeadForPipeline) return;
    setAddingToPipelineId(pipelineId);
    const leadId = (selectedLeadForPipeline._id || selectedLeadForPipeline.id || selectedLeadForPipeline.leadId)?.toString();
    const wasClosed = selectedLeadForPipeline.status === 'won' || selectedLeadForPipeline.status === 'lost';

    // Optimistically mark lead as in pipeline immediately
    setPipelineLeadIds(prev => new Set([...prev, leadId]));

    try {
      const { apiFetch } = await import('@/lib/api');

      // Use already-loaded pipelines — just stringify IDs properly
      const targetPipeline = (pipelines || []).find(p => (p._id || p.id)?.toString() === pipelineId?.toString());
      if (!targetPipeline || !targetPipeline.stages?.length) {
        setPipelineLeadIds(prev => { const s = new Set(prev); s.delete(leadId); return s; });
        setAddingToPipelineId(null);
        setIsPipelineModalOpen(false);
        setSelectedLeadForPipeline(null);
        return;
      }

      const firstStageId = (targetPipeline.stages[0]._id || targetPipeline.stages[0].id)?.toString();
      if (!leadId || !firstStageId) {
        setPipelineLeadIds(prev => { const s = new Set(prev); s.delete(leadId); return s; });
        setAddingToPipelineId(null);
        setIsPipelineModalOpen(false);
        setSelectedLeadForPipeline(null);
        toast.error(!firstStageId ? 'Pipeline data is corrupted (stage missing id) — contact admin' : 'Lead is missing an id');
        return;
      }

      // Reopen the lead first if it was previously won/lost — keeps wonAt/lostAt cleared.
      if (wasClosed) {
        const reopenRes = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'open' }),
        });
        if (!reopenRes.ok) {
          const err = await reopenRes.json().catch(() => ({}));
          setPipelineLeadIds(prev => { const s = new Set(prev); s.delete(leadId); return s; });
          setAddingToPipelineId(null);
          toast.error(err.message || 'Failed to reopen lead');
          return;
        }
      }

      const res = await apiFetch(`/api/teams/${teamId}/pipelines/${pipelineId}/move`, {
        method: 'PATCH',
        body: JSON.stringify({ leadId, fromStageId: null, toStageId: firstStageId, newPosition: 0 }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        console.error('Add to pipeline failed:', err);
        setPipelineLeadIds(prev => { const s = new Set(prev); s.delete(leadId); return s; });
        toast.error(err.message || 'Failed to add lead to pipeline');
      } else {
        await queryClient.invalidateQueries({ queryKey: ['pipelines', teamId] });
        await queryClient.invalidateQueries({ queryKey: ['leads', teamId] });
        queryClient.invalidateQueries({ queryKey: ['leads-paged', teamId] });
      }
    } catch (err) {
      console.error('Failed to add to pipeline:', err);
      setPipelineLeadIds(prev => { const s = new Set(prev); s.delete(leadId); return s; });
      toast.error('Failed to add lead to pipeline');
    }

    setAddingToPipelineId(null);
    setIsPipelineModalOpen(false);
    setSelectedLeadForPipeline(null);
    setSelectedLeadForDetail(null);
  };

  // Open bulk add-to-pipeline modal
  const openBulkPipelineModal = () => {
    setBulkPipelineId(null);
    setBulkStageId(null);
    setBulkAddResult(null);
    setIsBulkPipelineModalOpen(true);
  };

  // When user picks a pipeline in the bulk modal, auto-select its first stage
  const handleBulkPipelineSelect = (pipelineId) => {
    setBulkPipelineId(pipelineId);
    const p = (pipelines || []).find(pp => (pp._id || pp.id)?.toString() === pipelineId?.toString());
    const firstStageId = p?.stages?.[0] ? (p.stages[0]._id || p.stages[0].id)?.toString() : null;
    setBulkStageId(firstStageId);
  };

  // Derived: from current selection, which are eligible (not already in any pipeline) vs skipped
  const bulkEligibilityPreview = useMemo(() => {
    const eligible = [];
    const skipped = [];
    selectedLeadIds.forEach(id => {
      if (isLeadInPipeline(id)) skipped.push(id);
      else eligible.push(id);
    });
    return { eligible, skipped };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLeadIds, pipelineLeadIdsFromServer, pipelineLeadIds]);

  const handleBulkAddToPipeline = async () => {
    if (!bulkPipelineId || !bulkStageId) return;
    const { eligible } = bulkEligibilityPreview;
    const skippedCount = selectedLeadIds.size - eligible.length;

    if (eligible.length === 0) {
      setBulkAddResult({ added: 0, skipped: skippedCount, failed: 0 });
      return;
    }

    setIsBulkAddingToPipeline(true);
    // Optimistically mark all eligible as in-pipeline
    setPipelineLeadIds(prev => new Set([...prev, ...eligible]));

    try {
      const { apiFetch } = await import('@/lib/api');
      const results = await Promise.allSettled(
        eligible.map(leadId =>
          apiFetch(`/api/teams/${teamId}/pipelines/${bulkPipelineId}/move`, {
            method: 'PATCH',
            body: JSON.stringify({ leadId, fromStageId: null, toStageId: bulkStageId, newPosition: 0 }),
          }).then(async res => {
            if (!res.ok) {
              const err = await res.json().catch(() => ({}));
              throw new Error(err.message || 'Failed');
            }
            return leadId;
          })
        )
      );

      const added = results.filter(r => r.status === 'fulfilled').length;
      const failed = results.length - added;

      // Roll back optimistic marks for failed leads
      if (failed > 0) {
        const failedIds = results
          .map((r, i) => (r.status === 'rejected' ? eligible[i] : null))
          .filter(Boolean);
        setPipelineLeadIds(prev => {
          const next = new Set(prev);
          failedIds.forEach(id => next.delete(id));
          return next;
        });
      }

      await queryClient.invalidateQueries({ queryKey: ['pipelines', teamId] });
      await queryClient.invalidateQueries({ queryKey: ['leads', teamId] });
      queryClient.invalidateQueries({ queryKey: ['leads-paged', teamId] });

      setBulkAddResult({ added, skipped: skippedCount, failed });

      if (added > 0) {
        toast.success(`${added} lead${added > 1 ? 's' : ''} added to pipeline`);
      }
      if (failed > 0) {
        toast.error(`${failed} lead${failed > 1 ? 's' : ''} failed to add`);
      }
    } catch (err) {
      console.error('Bulk add to pipeline failed:', err);
      toast.error('Failed to add leads to pipeline');
      setBulkAddResult({ added: 0, skipped: skippedCount, failed: eligible.length });
    } finally {
      setIsBulkAddingToPipeline(false);
    }
  };

  const closeBulkPipelineModal = () => {
    // If the last action actually moved leads, clear selection on close
    if (bulkAddResult && bulkAddResult.added > 0) {
      setSelectedLeadIds(new Set());
    }
    setIsBulkPipelineModalOpen(false);
    setBulkPipelineId(null);
    setBulkStageId(null);
    setBulkAddResult(null);
  };

  const handleSearchChange = useCallback((e) => {
    const value = e.target.value;
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      setSearchQuery(value);
    }, 300);
  }, []);

  const activeFilterCount = [selectedLabel, selectedOwner, selectedSource, dateRange].filter(Boolean).length;

  return (
    <div className="flex h-full bg-gray-50/50 dark:bg-gray-950 relative">
      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Page Header */}
        <div className="px-6 pt-6 pb-4 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white tracking-tight">Leads</h1>
              <p className="text-[13px] text-gray-500 dark:text-gray-400 mt-0.5">
                {totalLeads > 0 ? `${totalLeads} total lead${totalLeads !== 1 ? 's' : ''}` : 'Manage your sales leads'}
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => {
                  const XLSX = require('xlsx');
                  const exportData = leads.map(l => ({
                    Title: l.title || '',
                    Email: l.email || '',
                    Phone: l.phone || '',
                    Website: l.website || '',
                    Value: l.value || '',
                    Source: l.source || '',
                    'Next Activity': l.nextActivity || '',
                    Labels: (l.labels || []).join('; '),
                    Status: l.status || '',
                    'Created At': l.createdAt ? new Date(l.createdAt).toLocaleDateString() : '',
                  }));
                  const ws = XLSX.utils.json_to_sheet(exportData);
                  ws['!cols'] = Object.keys(exportData[0] || {}).map(() => ({ wch: 20 }));
                  const wb = XLSX.utils.book_new();
                  XLSX.utils.book_append_sheet(wb, ws, 'Leads');
                  XLSX.writeFile(wb, `leads_export_${new Date().toISOString().slice(0, 10)}.xlsx`);
                  toast.success(`Exported ${exportData.length} leads`);
                }}
                disabled={leads.length === 0}
                className="flex items-center gap-1.5 px-3.5 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-[13px] font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Download size={15} />
                Export
              </button>
              <button
                onClick={() => setIsFileImportModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 border border-gray-200 dark:border-gray-700 rounded-lg text-[13px] font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
              >
                <Upload size={15} />
                Import
              </button>
              <button
                onClick={() => setIsAddDrawerOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[13px] font-semibold transition-colors shadow-sm"
              >
                <Plus size={16} />
                Add Lead
              </button>
            </div>
          </div>

          {/* Search + Filters row */}
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input
                type="text"
                placeholder="Search leads..."
                className="w-full pl-9 pr-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/10 rounded-lg text-[13px] font-medium transition-all outline-none text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
                onChange={handleSearchChange}
              />
            </div>

            <div className="h-5 w-px bg-gray-200 dark:bg-gray-700" />

            <div className="flex items-center gap-1.5">
              {/* Labels filter */}
              <div className="relative" ref={labelDropdownRef}>
                <button
                  onClick={() => { setLabelDropdownOpen(v => !v); setOwnerDropdownOpen(false); setDateDropdownOpen(false); setSourceDropdownOpen(false); }}
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-medium transition-all",
                    selectedLabel
                      ? "bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 ring-1 ring-indigo-200 dark:ring-indigo-800"
                      : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
                  )}
                >
                  <Tag size={13} />
                  {selectedLabel || 'Label'}
                  <ChevronDown size={12} />
                </button>
                {labelDropdownOpen && (
                  <div className="absolute left-0 top-full mt-1 z-50 min-w-[160px] max-h-[280px] overflow-y-auto bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg py-1">
                    <button
                      onClick={() => { setSelectedLabel(null); setLabelDropdownOpen(false); }}
                      className={cn("w-full text-left px-3 py-1.5 text-[12px] font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors", !selectedLabel && "text-indigo-600")}
                    >
                      All labels
                    </button>
                    {allLabels.length === 0 && (
                      <div className="px-3 py-1.5 text-[12px] text-gray-400">No labels yet</div>
                    )}
                    {allLabels.map(label => (
                      <button
                        key={label}
                        onClick={() => { setSelectedLabel(label); setLabelDropdownOpen(false); }}
                        className={cn("w-full text-left px-3 py-1.5 text-[12px] font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors", selectedLabel === label && "text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20")}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Owner filter */}
              <div className="relative" ref={ownerDropdownRef}>
                <button
                  onClick={() => { setOwnerDropdownOpen(v => !v); setLabelDropdownOpen(false); setDateDropdownOpen(false); setSourceDropdownOpen(false); }}
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-medium transition-all",
                    selectedOwner
                      ? "bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 ring-1 ring-indigo-200 dark:ring-indigo-800"
                      : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
                  )}
                >
                  <User size={13} />
                  {selectedOwner ? (teamMembers.find(m => (m.userId?._id || m.userId)?.toString() === selectedOwner)?.user?.firstName || 'Owner') : 'Owner'}
                  <ChevronDown size={12} />
                </button>
                {ownerDropdownOpen && (
                  <div className="absolute left-0 top-full mt-1 z-50 min-w-[180px] bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg overflow-hidden py-1">
                    <div className="max-h-64 overflow-y-auto">
                    <button
                      onClick={() => { setSelectedOwner(null); setOwnerDropdownOpen(false); }}
                      className={cn("w-full text-left px-3 py-1.5 text-[12px] font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors", !selectedOwner && "text-indigo-600")}
                    >
                      All owners
                    </button>
                    {teamMembers.map(member => {
                      const memberId = (member.userId?._id || member.userId)?.toString();
                      const name = [member.user?.firstName, member.user?.lastName].filter(p => p && p.trim() !== '-').join(' ') || member.user?.email || 'Unknown';
                      return (
                        <button
                          key={memberId}
                          onClick={() => { setSelectedOwner(memberId); setOwnerDropdownOpen(false); }}
                          className={cn("w-full text-left px-3 py-1.5 text-[12px] font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors", selectedOwner === memberId && "text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20")}
                        >
                          {name}
                        </button>
                      );
                    })}
                    {teamMembers.length === 0 && (
                      <div className="px-3 py-1.5 text-[12px] text-gray-400">No members</div>
                    )}
                    </div>
                  </div>
                )}
              </div>

              {/* Source filter */}
              <div className="relative" ref={sourceDropdownRef}>
                <button
                  onClick={() => { setSourceDropdownOpen(v => !v); setLabelDropdownOpen(false); setOwnerDropdownOpen(false); setDateDropdownOpen(false); }}
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-medium transition-all",
                    selectedSource
                      ? "bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 ring-1 ring-indigo-200 dark:ring-indigo-800"
                      : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
                  )}
                >
                  <Globe size={13} />
                  {selectedSource || 'Source'}
                  <ChevronDown size={12} />
                </button>
                {sourceDropdownOpen && (
                  <div className="absolute left-0 top-full mt-1 z-50 min-w-[180px] bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg overflow-hidden py-1">
                    <div className="max-h-64 overflow-y-auto">
                      <button
                        onClick={() => { setSelectedSource(null); setSourceDropdownOpen(false); }}
                        className={cn("w-full text-left px-3 py-1.5 text-[12px] font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors", !selectedSource && "text-indigo-600")}
                      >
                        All sources
                      </button>
                      {allSources.map(source => (
                        <button
                          key={source}
                          onClick={() => { setSelectedSource(source); setSourceDropdownOpen(false); }}
                          className={cn("w-full text-left px-3 py-1.5 text-[12px] font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors", selectedSource === source && "text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20")}
                        >
                          {source}
                        </button>
                      ))}
                      {allSources.length === 0 && (
                        <div className="px-3 py-1.5 text-[12px] text-gray-400">No sources yet</div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Date filter */}
              <div className="relative" ref={dateDropdownRef}>
                <button
                  onClick={() => { setDateDropdownOpen(v => !v); setLabelDropdownOpen(false); setOwnerDropdownOpen(false); setSourceDropdownOpen(false); }}
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-medium transition-all",
                    dateRange
                      ? "bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 ring-1 ring-indigo-200 dark:ring-indigo-800"
                      : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
                  )}
                >
                  <Calendar size={13} />
                  {dateRange && dateRange[0] && dateRange[1]
                    ? `${dateRange[0].format('MMM D')} – ${dateRange[1].format('MMM D')}`
                    : 'Date'}
                  <ChevronDown size={12} />
                </button>
                {dateDropdownOpen && (
                  <div className="absolute left-0 top-full mt-1 z-50 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg p-3 min-w-[260px]">
                    <div className="flex flex-col gap-2">
                      <p className="text-[11px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Filter by date</p>
                      <div className="flex flex-wrap gap-1.5 mb-1">
                        {[
                          { label: 'Today', range: [dayjs().startOf('day'), dayjs().endOf('day')] },
                          { label: '7 days', range: [dayjs().subtract(6, 'day').startOf('day'), dayjs().endOf('day')] },
                          { label: '30 days', range: [dayjs().subtract(29, 'day').startOf('day'), dayjs().endOf('day')] },
                          { label: 'This month', range: [dayjs().startOf('month'), dayjs().endOf('day')] },
                          { label: 'Last month', range: [dayjs().subtract(1, 'month').startOf('month'), dayjs().subtract(1, 'month').endOf('month')] },
                        ].map(preset => (
                          <button
                            key={preset.label}
                            onClick={() => { setDateRange(preset.range); setDateDropdownOpen(false); }}
                            className="px-2.5 py-1 text-[11px] font-medium rounded-md bg-gray-50 dark:bg-gray-800 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-900/20 dark:hover:text-indigo-400 transition-colors text-gray-600 dark:text-gray-400"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                      <DatePicker.RangePicker
                        size="small"
                        value={dateRange}
                        onChange={(dates) => { setDateRange(dates); if (dates) setDateDropdownOpen(false); }}
                        className="w-full"
                        allowClear
                      />
                      {dateRange && (
                        <button
                          onClick={() => { setDateRange(null); setDateDropdownOpen(false); }}
                          className="text-[12px] font-medium text-red-500 hover:text-red-600 mt-0.5 self-start"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {activeFilterCount > 0 && (
                <button
                  onClick={() => { setSelectedLabel(null); setSelectedOwner(null); setSelectedSource(null); setDateRange(null); }}
                  className="flex items-center gap-1 px-2 py-1.5 text-[12px] font-medium text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                >
                  <X size={12} />
                  Clear all
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Bulk Action Bar */}
        <AnimatePresence>
          {selectedLeadIds.size > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="flex items-center gap-3 bg-indigo-600 dark:bg-indigo-700 px-6 py-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded bg-white/20 flex items-center justify-center text-white text-[11px] font-bold">
                    {selectedLeadIds.size}
                  </div>
                  <span className="text-[13px] font-medium text-white/90">
                    selected
                  </span>
                </div>
                <div className="flex-1" />
                <button
                  onClick={() => setSelectedLeadIds(new Set())}
                  className="text-[12px] font-medium text-white/70 hover:text-white transition-colors"
                >
                  Deselect
                </button>
                <div className="h-4 w-px bg-white/20" />
                <button
                  onClick={openBulkPipelineModal}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 text-white text-[12px] font-medium rounded-md transition-colors"
                >
                  <ArrowUpRight size={13} />
                  Add to pipeline
                </button>
                <button
                  onClick={() => setShowBulkDeleteConfirm(true)}
                  disabled={bulkDelete.isPending}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/80 hover:bg-red-500 text-white text-[12px] font-medium rounded-md transition-colors disabled:opacity-50"
                >
                  {bulkDelete.isPending ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                  Delete
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bulk Delete Confirmation Modal */}
        {showBulkDeleteConfirm && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-[9999]" onClick={() => setShowBulkDeleteConfirm(false)}>
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl p-6 max-w-sm w-full mx-4 border border-gray-200 dark:border-gray-700"
            >
              <div className="flex items-start gap-3 mb-5">
                <div className="w-9 h-9 rounded-lg bg-red-50 dark:bg-red-900/30 flex items-center justify-center shrink-0 mt-0.5">
                  <Trash2 size={18} className="text-red-600 dark:text-red-400" />
                </div>
                <div>
                  <h3 className="text-[15px] font-semibold text-gray-900 dark:text-gray-100">Delete {selectedLeadIds.size} lead{selectedLeadIds.size > 1 ? 's' : ''}?</h3>
                  <p className="text-[13px] text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">This action cannot be undone.</p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={() => setShowBulkDeleteConfirm(false)}
                  className="px-3.5 py-2 text-[13px] font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleBulkDelete}
                  disabled={bulkDelete.isPending}
                  className="px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white text-[13px] font-semibold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50"
                >
                  {bulkDelete.isPending && <Loader2 size={13} className="animate-spin" />}
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Table */}
        <div className="flex-1 leads-table-scroll bg-white dark:bg-gray-900 mx-4 mt-4 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-[5]">
              <tr className="bg-gray-50 dark:bg-gray-800/80">
                <th className="px-4 py-3 w-10 border-b border-gray-200 dark:border-gray-700">
                  <input
                    type="checkbox"
                    checked={leads.length > 0 && selectedLeadIds.size === leads.length}
                    onChange={toggleSelectAll}
                    className="rounded border-gray-300 dark:border-gray-600 text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5 cursor-pointer"
                  />
                </th>
                <th className="px-3 py-3 text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider border-b border-gray-200 dark:border-gray-700">Lead Name</th>
                {!hideTwilio && <th className="px-2 py-3 w-10 text-center border-b border-gray-200 dark:border-gray-700"></th>}
                <th className="px-3 py-3 text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider border-b border-gray-200 dark:border-gray-700 min-w-[200px]">Activity</th>
                <th className="px-3 py-3 text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider border-b border-gray-200 dark:border-gray-700">Labels</th>
                <th className="px-3 py-3 text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider border-b border-gray-200 dark:border-gray-700">Value</th>
                <th className="px-3 py-3 text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider border-b border-gray-200 dark:border-gray-700">Source</th>
                <th className="px-3 py-3 text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider border-b border-gray-200 dark:border-gray-700">Created</th>
                <th className="px-3 py-3 text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider border-b border-gray-200 dark:border-gray-700">Follow Up</th>
                <th className="px-3 py-3 text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider border-b border-gray-200 dark:border-gray-700">Owner</th>
                <th className="px-3 py-3 w-10 border-b border-gray-200 dark:border-gray-700"></th>
              </tr>
            </thead>
            <tbody className={cn("transition-opacity duration-200", isFetchingLeads && !isLoadingLeads && "opacity-40 pointer-events-none")}>
              {/* Skeleton loading rows */}
              {isLoadingLeads && Array.from({ length: PAGE_SIZE }).map((_, i) => (
                <tr key={`skeleton-${i}`} className="border-b border-gray-100 dark:border-gray-800/50">
                  <td className="px-4 py-3.5"><div className="skeleton-pulse w-3.5 h-3.5 rounded" /></td>
                  <td className="px-3 py-3.5"><div className="skeleton-pulse h-4 rounded" style={{ width: `${55 + (i * 7) % 40}%` }} /></td>
                  {!hideTwilio && <td className="px-2 py-3.5"><div className="skeleton-pulse w-7 h-7 rounded-full mx-auto" /></td>}
                  <td className="px-3 py-3.5"><div className="skeleton-pulse h-3.5 w-20 rounded" /></td>
                  <td className="px-3 py-3.5"><div className="flex gap-1"><div className="skeleton-pulse h-5 w-12 rounded" />{i % 2 === 0 && <div className="skeleton-pulse h-5 w-10 rounded" />}</div></td>
                  <td className="px-3 py-3.5"><div className="skeleton-pulse h-4 w-14 rounded" /></td>
                  <td className="px-3 py-3.5"><div className="flex items-center gap-1.5"><div className="skeleton-pulse w-4 h-4 rounded-full" /><div className="skeleton-pulse h-3.5 w-14 rounded" /></div></td>
                  <td className="px-3 py-3.5"><div className="skeleton-pulse h-3.5 w-20 rounded" /></td>
                  <td className="px-3 py-3.5"><div className="skeleton-pulse h-3.5 w-14 rounded" /></td>
                  <td className="px-3 py-3.5"><div className="skeleton-pulse h-3.5 w-16 rounded" /></td>
                  <td className="px-3 py-3.5"></td>
                </tr>
              ))}
              {!isLoadingLeads && leads.map((lead) => (
                <tr
                  key={lead._id || lead.id}
                  onClick={() => setSelectedLeadForDetail(lead)}
                  className={cn(
                    "border-b border-gray-100 dark:border-gray-800/50 hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors duration-100 group cursor-pointer",
                    selectedLeadIds.has(lead._id || lead.id) && "bg-indigo-50/50 dark:bg-indigo-950/20"
                  )}
                >
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selectedLeadIds.has(lead._id || lead.id)}
                      onChange={() => toggleLeadSelection(lead._id || lead.id)}
                      className="rounded border-gray-300 dark:border-gray-600 text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5 cursor-pointer"
                    />
                  </td>
                  <td className="px-3 py-3 max-w-[200px]">
                    <span className="text-[13px] font-semibold text-gray-900 dark:text-gray-100 truncate block">{lead.title}</span>
                    {lead.email && <span className="text-[11px] text-gray-400 dark:text-gray-500 truncate block mt-0.5">{lead.email}</span>}
                  </td>
                  {!hideTwilio && (
                    <td className="px-2 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <CallButton
                        teamId={teamId}
                        leadId={lead._id || lead.id}
                        leadPhone={lead.phone}
                        leadTitle={lead.title}
                        compact
                      />
                    </td>
                  )}
                  <td className="px-3 py-3 max-w-[220px]">
                    {lead.nextActivity ? (
                      <AntTooltip title={lead.nextActivity} placement="topLeft">
                        <div className="flex items-center gap-1.5 text-[12px] font-medium text-amber-600 dark:text-amber-400">
                          <AlertTriangle size={12} className="shrink-0" />
                          <span className="truncate">{lead.nextActivity}</span>
                        </div>
                      </AntTooltip>
                    ) : (
                      <span className="text-[12px] text-gray-300 dark:text-gray-600">--</span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1">
                      {(lead.labels || []).slice(0, 2).map((label, idx) => (
                        <span key={idx} className="inline-flex px-1.5 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 rounded text-[10px] font-medium">
                          {label}
                        </span>
                      ))}
                      {(lead.labels || []).length > 2 && (
                        <span className="inline-flex px-1.5 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-400 rounded text-[10px] font-medium">
                          +{lead.labels.length - 2}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-[13px] font-semibold text-gray-900 dark:text-gray-100 tabular-nums">
                    {formatValue(lead.value)}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-1.5 text-[12px] text-gray-500 dark:text-gray-400">
                      <Globe size={12} className="shrink-0 text-gray-400 dark:text-gray-500" />
                      <span className="truncate">{lead.source || '--'}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-[12px] text-gray-500 dark:text-gray-400 tabular-nums whitespace-nowrap">{formatDate(lead.createdAt || lead.created)}</td>
                  <td className="px-3 py-3">
                    {lead.followUp?.status === 'pending' && lead.followUp?.scheduledAt ? (
                      <div className="flex items-center gap-1.5 text-[12px] font-medium text-amber-600 dark:text-amber-400">
                        <Bell size={12} className="shrink-0" />
                        <span className="truncate whitespace-nowrap">{new Date(lead.followUp.scheduledAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })}</span>
                      </div>
                    ) : lead.followUp?.status === 'completed' ? (
                      <div className="flex items-center gap-1.5 text-[12px] font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle size={12} className="shrink-0" />
                        <span>Done</span>
                      </div>
                    ) : lead.followUp?.status === 'missed' ? (
                      <div className="flex items-center gap-1.5 text-[12px] font-medium text-red-500 dark:text-red-400">
                        <AlertTriangle size={12} className="shrink-0" />
                        <span>Missed</span>
                      </div>
                    ) : (
                      <span className="text-[12px] text-gray-300 dark:text-gray-600">--</span>
                    )}
                  </td>
                  <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                    {isAdmin ? (
                      <Select
                        showSearch
                        filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
                        value={lead.ownerId || undefined}
                        onChange={(val) => {
                          const leadId = lead._id || lead.id;
                          updateLead.mutate(
                            { leadId, data: { ownerId: val || null } },
                            {
                              onSuccess: () => toast.success('Owner updated'),
                              onError: (err) => toast.error(err.message || 'Failed to update owner'),
                            }
                          );
                        }}
                        placeholder="Assign"
                        allowClear
                        size="small"
                        variant="borderless"
                        style={{ width: 120 }}
                        className="leads-owner-select"
                        options={teamMembers.map(m => ({
                          value: m.userId,
                          label: cleanName(m.user?.firstName, m.user?.lastName) || m.user?.email || m.userId,
                        }))}
                      />
                    ) : (
                      <span className="text-[12px] font-medium text-gray-600 dark:text-gray-300">
                        {(() => {
                          const info = lead.ownerId ? memberMap[lead.ownerId.toString()] : null;
                          const resolved = info?.user ? cleanName(info.user.firstName, info.user.lastName) || info.user.email : null;
                          return resolved || (lead.ownerName ? lead.ownerName.replace(/\s*-\s*$/, '').trim() : (lead.owner || '--'));
                        })()}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-100">
                      {(lead.status === 'won' || lead.status === 'lost') && (
                        <span className={cn("px-2 py-0.5 rounded text-[10px] font-semibold uppercase cursor-default", lead.status === 'won' ? "bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400" : "bg-red-50 dark:bg-red-900/30 text-red-500 dark:text-red-400")}>
                          {lead.status === 'won' ? 'Won' : 'Lost'}
                        </span>
                      )}
                      {lead.status !== 'won' && lead.status !== 'lost' && isLeadInPipeline(lead._id || lead.id) && (
                        <span className="px-2 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500 rounded text-[10px] font-medium cursor-default">
                          In Pipeline
                        </span>
                      )}
                      {lead.status !== 'won' && lead.status !== 'lost' && !isLeadInPipeline(lead._id || lead.id) && (
                        <button
                          onClick={() => handleMarkLeadStatus({ leadId: lead._id || lead.id, status: 'won' })}
                          disabled={markLeadStatus.isPending}
                          className="flex items-center gap-1 px-2 py-1 text-emerald-600 dark:text-emerald-400 rounded text-[11px] font-medium hover:bg-emerald-50 dark:hover:bg-emerald-900/30 transition-colors whitespace-nowrap disabled:opacity-50"
                        >
                          {markLeadStatus.isPending && markLeadStatus.variables?.leadId === (lead._id || lead.id) ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <CheckCircle size={12} />
                          )}
                          Won
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setSelectedLeadForPipeline(lead);
                          setIsPipelineModalOpen(true);
                        }}
                        className="flex items-center gap-1 px-2 py-1 text-indigo-600 dark:text-indigo-400 rounded text-[11px] font-medium hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors whitespace-nowrap"
                      >
                        <ArrowUpRight size={12} />
                        {lead.status === 'won' || lead.status === 'lost' || isLeadInPipeline(lead._id || lead.id) ? 'Re-add' : 'Pipeline'}
                      </button>
                      <button
                        onClick={() => deleteLead.mutate(lead._id || lead.id, { onSuccess: () => toast.success('Lead deleted'), onError: (err) => toast.error(err.message || 'Failed to delete lead') })}
                        disabled={deleteLead.isPending}
                        className="p-1 text-gray-300 dark:text-gray-600 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded transition-colors disabled:opacity-50"
                      >
                        {deleteLead.isPending ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!isLoadingLeads && leads.length === 0 && (
                <tr>
                  <td colSpan={11} className="px-6 py-20 text-center">
                    <div className="flex flex-col items-center">
                      <div className="w-12 h-12 bg-gray-100 dark:bg-gray-800 rounded-xl flex items-center justify-center text-gray-400 dark:text-gray-500 mb-3">
                        <Inbox size={24} />
                      </div>
                      <h3 className="text-[15px] font-semibold text-gray-900 dark:text-gray-100">No leads found</h3>
                      <p className="text-[13px] text-gray-500 dark:text-gray-400 mt-1 max-w-xs">
                        {activeFilterCount > 0 ? 'Try adjusting your filters to see more results.' : 'Get started by adding your first lead.'}
                      </p>
                      {activeFilterCount === 0 && (
                        <button
                          onClick={() => setIsAddDrawerOpen(true)}
                          className="mt-4 flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[13px] font-semibold transition-colors"
                        >
                          <Plus size={15} />
                          Add Lead
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!searchQuery && totalLeads > PAGE_SIZE && (
          <div className="flex items-center justify-between px-6 py-3 mx-4 mb-4">
            <span className="text-[12px] text-gray-500 dark:text-gray-400 tabular-nums">
              Showing {((currentPage - 1) * PAGE_SIZE) + 1}–{Math.min(currentPage * PAGE_SIZE, totalLeads)} of {totalLeads}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => { if (currentPage > 1) { setCurrentPage(currentPage - 1); window.scrollTo({ top: 0, behavior: 'smooth' }); } }}
                disabled={currentPage <= 1}
                className="px-2.5 py-1.5 text-[12px] font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-md transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              {Array.from({ length: Math.min(Math.ceil(totalLeads / PAGE_SIZE), 7) }, (_, i) => {
                const totalPages = Math.ceil(totalLeads / PAGE_SIZE);
                let pageNum;
                if (totalPages <= 7) {
                  pageNum = i + 1;
                } else if (currentPage <= 4) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 3) {
                  pageNum = totalPages - 6 + i;
                } else {
                  pageNum = currentPage - 3 + i;
                }
                return (
                  <button
                    key={pageNum}
                    onClick={() => { setCurrentPage(pageNum); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    className={cn(
                      "w-8 h-8 flex items-center justify-center rounded-md text-[12px] font-medium transition-colors",
                      currentPage === pageNum
                        ? "bg-indigo-600 text-white"
                        : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
                    )}
                  >
                    {pageNum}
                  </button>
                );
              })}
              <button
                onClick={() => { if (currentPage < Math.ceil(totalLeads / PAGE_SIZE)) { setCurrentPage(currentPage + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); } }}
                disabled={currentPage >= Math.ceil(totalLeads / PAGE_SIZE)}
                className="px-2.5 py-1.5 text-[12px] font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-md transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add Lead Drawer (Right Side) */}
      <AnimatePresence>
        {isAddDrawerOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/20 backdrop-blur-sm"
              onClick={() => setIsAddDrawerOpen(false)}
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative w-full max-w-md bg-white dark:bg-gray-900 h-full shadow-2xl flex flex-col"
            >
              <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between bg-white dark:bg-gray-900 sticky top-0 z-10">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
                    <UserPlus size={20} />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100">Add New Lead</h3>
                </div>
                <button onClick={() => setIsAddDrawerOpen(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors">
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-3">
                {/* Title - full width */}
                <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 focus-within:border-indigo-500 transition-colors group/field">
                  <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 ${formData.title ? 'top-0 -translate-y-1/2 text-[9px]' : 'top-1/2 -translate-y-1/2 text-[11px] group-focus-within/field:top-0 group-focus-within/field:-translate-y-1/2 group-focus-within/field:text-[9px]'} font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500`}>
                    Lead Title / Company <span className="text-red-500">*</span>
                  </span>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder=""
                    className="w-full text-sm bg-transparent border-none focus:outline-none font-medium text-gray-900 dark:text-gray-100"
                    autoFocus
                  />
                </div>

                {/* Email */}
                <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 focus-within:border-indigo-500 transition-colors group/field">
                  <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 ${formData.email ? 'top-0 -translate-y-1/2 text-[9px]' : 'top-1/2 -translate-y-1/2 text-[11px] group-focus-within/field:top-0 group-focus-within/field:-translate-y-1/2 group-focus-within/field:text-[9px]'} font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500`}>
                    <Mail size={10} />
                    Email <span className="text-red-500">*</span>
                  </span>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder=""
                    className="w-full text-sm bg-transparent border-none focus:outline-none font-medium text-gray-900 dark:text-gray-100"
                  />
                </div>

                {/* Phone */}
                <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 focus-within:border-indigo-500 transition-colors group/field">
                  <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 ${formData.phone ? 'top-0 -translate-y-1/2 text-[9px]' : 'top-1/2 -translate-y-1/2 text-[11px] group-focus-within/field:top-0 group-focus-within/field:-translate-y-1/2 group-focus-within/field:text-[9px]'} font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500`}>
                    <PhoneCall size={10} />
                    Phone
                  </span>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={formData.phone}
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/[^0-9+\-\s()]/g, '');
                      setFormData({ ...formData, phone: cleaned });
                    }}
                    placeholder=""
                    className="w-full text-sm bg-transparent border-none focus:outline-none font-medium text-gray-900 dark:text-gray-100"
                  />
                </div>

                {/* Website */}
                <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 focus-within:border-indigo-500 transition-colors group/field">
                  <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 ${formData.website ? 'top-0 -translate-y-1/2 text-[9px]' : 'top-1/2 -translate-y-1/2 text-[11px] group-focus-within/field:top-0 group-focus-within/field:-translate-y-1/2 group-focus-within/field:text-[9px]'} font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500`}>
                    <Globe size={10} />
                    Website
                  </span>
                  <input
                    type="url"
                    value={formData.website}
                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                    placeholder=""
                    className="w-full text-sm bg-transparent border-none focus:outline-none font-medium text-gray-900 dark:text-gray-100"
                  />
                </div>

                {/* Next Activity */}
                <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 focus-within:border-indigo-500 transition-colors group/field">
                  <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 ${formData.nextActivity ? 'top-0 -translate-y-1/2 text-[9px]' : 'top-1/2 -translate-y-1/2 text-[11px] group-focus-within/field:top-0 group-focus-within/field:-translate-y-1/2 group-focus-within/field:text-[9px]'} font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500`}>
                    <Calendar size={10} />
                    Next Activity
                  </span>
                  <input
                    type="text"
                    value={formData.nextActivity}
                    onChange={(e) => setFormData({ ...formData, nextActivity: e.target.value })}
                    placeholder=""
                    className="w-full text-sm bg-transparent border-none focus:outline-none font-medium text-gray-900 dark:text-gray-100"
                  />
                </div>

                {/* Value */}
                <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 focus-within:border-indigo-500 transition-colors group/field">
                  <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 ${formData.value ? 'top-0 -translate-y-1/2 text-[9px]' : 'top-1/2 -translate-y-1/2 text-[11px] group-focus-within/field:top-0 group-focus-within/field:-translate-y-1/2 group-focus-within/field:text-[9px]'} font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500`}>
                    <DollarSign size={10} />
                    Value
                  </span>
                  <input
                    type="text"
                    value={formData.value}
                    onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                    placeholder=""
                    className="w-full text-sm bg-transparent border-none focus:outline-none font-medium text-gray-900 dark:text-gray-100"
                  />
                </div>

                {/* Labels - full width */}
                <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 focus-within:border-indigo-500 transition-colors group/field">
                  <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 ${(formData.labels && formData.labels.length > 0) ? 'top-0 -translate-y-1/2 text-[9px]' : 'top-1/2 -translate-y-1/2 text-[11px] group-focus-within/field:top-0 group-focus-within/field:-translate-y-1/2 group-focus-within/field:text-[9px]'} font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500`}>
                    <Tag size={10} />
                    Labels (Comma sep.)
                  </span>
                  <input
                    type="text"
                    placeholder=""
                    onChange={(e) => setFormData({ ...formData, labels: e.target.value.split(',').map(l => l.trim()).filter(l => l) })}
                    className="w-full text-sm bg-transparent border-none focus:outline-none font-medium text-gray-900 dark:text-gray-100"
                  />
                </div>

                {/* Source Origin - full width */}
                <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 focus-within:border-indigo-500 transition-colors group/field">
                  <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 top-0 -translate-y-1/2 text-[9px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500 z-10`}>
                    Source Origin
                  </span>
                  <Select
                    showSearch
                    filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
                    value={formData.source}
                    onChange={(val) => setFormData({ ...formData, source: val })}
                    className="w-full"
                    variant="borderless"
                    size="small"
                    placeholder=""
                    options={[
                      { value: 'Manually created', label: 'Manually created' },
                      { value: 'Website Form', label: 'Website Form' },
                      { value: 'LinkedIn', label: 'LinkedIn' },
                      { value: 'Referral', label: 'Referral' },
                      ...customSources.map(s => ({ value: s, label: s })),
                    ]}
                    dropdownRender={(menu) => (
                      <>
                        {menu}
                        <div className="border-t border-gray-100 p-2">
                          <button
                            onMouseDown={(e) => { e.preventDefault(); setCustomSourceInput(''); setShowCustomSourceModal(true); }}
                            className="w-full flex items-center gap-2 px-3 py-2 text-indigo-600 hover:bg-indigo-50 rounded-lg text-sm font-semibold transition-colors"
                          >
                            <Plus size={14} />
                            Add custom source
                          </button>
                        </div>
                      </>
                    )}
                  />
                </div>

                {/* Owner - full width */}
                <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 focus-within:border-indigo-500 transition-colors group/field">
                  <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 top-0 -translate-y-1/2 text-[9px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500 z-10`}>
                    <Users size={10} />
                    Owner
                  </span>
                  <Select
                    showSearch
                    filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
                    value={formData.ownerId}
                    onChange={(val) => setFormData({ ...formData, ownerId: val })}
                    className="w-full"
                    variant="borderless"
                    size="small"
                    placeholder=""
                    disabled={!isAdmin}
                    options={
                      isAdmin
                        ? [
                            { value: '', label: 'Unassigned' },
                            ...teamMembers.map((m) => ({
                              value: m.userId,
                              label: m.user ? cleanName(m.user.firstName, m.user.lastName) || m.user.email : m.userId,
                            })),
                          ]
                        : (() => {
                            const self = teamMembers.find(m => (m.userId?._id || m.userId)?.toString() === user?.id?.toString());
                            const label = self?.user
                              ? (cleanName(self.user.firstName, self.user.lastName) || self.user.email)
                              : (user ? (cleanName(user.firstName, user.lastName) || user.email) : 'Me');
                            return [{ value: user?.id || '', label }];
                          })()
                    }
                  />
                </div>

                {/* Comments - full width */}
                <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg px-3 pt-4 pb-2 focus-within:border-indigo-500 transition-colors group/field">
                  <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 top-0 -translate-y-1/2 text-[9px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500`}>
                    <MessageSquare size={10} />
                    Comments
                  </span>
                  <textarea
                    value={formData.comments}
                    onChange={(e) => setFormData({ ...formData, comments: e.target.value })}
                    placeholder="Add any notes or comments..."
                    className="w-full min-h-[80px] text-sm bg-transparent border-none focus:outline-none font-medium text-gray-900 dark:text-gray-100 resize-none placeholder-gray-300"
                  />
                </div>
              </div>

              <div className="p-6 bg-gray-50 dark:bg-gray-800/50 border-t border-gray-100 dark:border-gray-800 flex gap-3">
                <button
                  onClick={() => setIsAddDrawerOpen(false)}
                  className="flex-1 px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-bold text-gray-600 dark:text-gray-400 hover:bg-white dark:hover:bg-gray-800 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddLead}
                  disabled={createLead.isPending || !formData.title?.trim() || !isValidEmail(formData.email)}
                  className="flex-1 px-4 py-3 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {createLead.isPending && <Loader2 size={14} className="animate-spin" />}
                  {createLead.isPending ? 'Creating...' : 'Create Lead'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Custom Source Modal */}
      {showCustomSourceModal && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={() => setShowCustomSourceModal(false)} />
          <div className="relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">Add Custom Source</h3>
              <button onClick={() => setShowCustomSourceModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 hover:text-gray-600 transition-colors"><X size={16} /></button>
            </div>
            <input
              autoFocus
              type="text"
              value={customSourceInput}
              onChange={e => setCustomSourceInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && customSourceInput.trim()) {
                  const val = customSourceInput.trim();
                  setCustomSources(prev => prev.includes(val) ? prev : [...prev, val]);
                  setFormData(f => ({ ...f, source: val }));
                  setShowCustomSourceModal(false);
                }
              }}
              placeholder="e.g. Cold Outreach"
              className="w-full px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 dark:bg-gray-800 dark:text-gray-100"
            />
            <div className="flex gap-3">
              <button onClick={() => setShowCustomSourceModal(false)} className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-bold text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                Cancel
              </button>
              <button
                onClick={() => {
                  const val = customSourceInput.trim();
                  if (!val) return;
                  setCustomSources(prev => prev.includes(val) ? prev : [...prev, val]);
                  setFormData(f => ({ ...f, source: val }));
                  setShowCustomSourceModal(false);
                }}
                disabled={!customSourceInput.trim()}
                className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Add Source
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Add Modal */}
      {isBulkModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
                  <FileText size={20} />
                </div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100">Bulk Add Leads</h3>
              </div>
              <button onClick={() => setIsBulkModalOpen(false)} className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">
                  Format: Title*, Email*, Next Activity, Labels (sep by ;), Source, Owner, Value
                </label>
                <textarea
                  rows={8}
                  value={bulkLeadsText}
                  onChange={(e) => setBulkLeadsText(e.target.value)}
                  placeholder="Acme Corp, john@acme.com, Call, Hot;New, Website, HERAT SHAH&#10;Globex Inc, jane@globex.com, Meeting, Warm, LinkedIn, SALES TEAM"
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all font-bold text-gray-900 resize-none dark:bg-gray-800 dark:text-gray-100 dark:border-gray-700 dark:placeholder-gray-500"
                  autoFocus
                />
              </div>
              <p className="text-xs text-gray-500 bg-blue-50 p-3 rounded-lg border border-blue-100">
                <strong>Tip:</strong> Title and Email are required. Use commas to separate fields; for labels, use semicolons.
              </p>
              {bulkJobId && jobStatus && (
                <div className="bg-gray-50 dark:bg-gray-800/50 p-4 rounded-xl border border-gray-200 dark:border-gray-700 space-y-2">
                  <div className="flex items-center justify-between text-sm font-bold">
                    <span className="text-gray-700 dark:text-gray-300">Import Progress</span>
                    <span className="text-indigo-600">{jobStatus.progress || 0}%</span>
                  </div>
                  <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                    <div
                      className="bg-indigo-600 h-2 rounded-full transition-all"
                      style={{ width: `${jobStatus.progress || 0}%` }}
                    />
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Status: <span className="font-bold">{jobStatus.status}</span>
                    {jobStatus.result && ` — ${jobStatus.result.imported} imported, ${jobStatus.result.failed} failed${jobStatus.result.skippedDuplicates ? `, ${jobStatus.result.skippedDuplicates} skipped (duplicate email)` : ''}`}
                  </p>
                  {(jobStatus.status === 'completed' || jobStatus.status === 'failed') && (
                    <button
                      onClick={() => { setBulkJobId(null); setIsBulkModalOpen(false); }}
                      className="text-xs font-bold text-indigo-600 hover:text-indigo-700"
                    >
                      Done
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="p-6 bg-gray-50 dark:bg-gray-800/50 flex gap-3">
              <button
                onClick={() => setIsBulkModalOpen(false)}
                className="flex-1 px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-bold text-gray-600 dark:text-gray-400 hover:bg-white dark:hover:bg-gray-800 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleBulkAdd}
                disabled={bulkImport.isPending}
                className="flex-1 px-4 py-3 bg-emerald-600 text-white rounded-xl text-sm font-bold hover:bg-emerald-700 shadow-lg shadow-emerald-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {bulkImport.isPending && <Loader2 size={14} className="animate-spin" />}
                {bulkImport.isPending ? 'Importing...' : 'Import Leads'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* File Import Modal */}
      {isFileImportModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden">
            {/* Header */}
            <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-900/30 rounded-xl flex items-center justify-center text-indigo-600">
                  <Upload size={20} />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100">Bulk Import Leads</h3>
                  <p className="text-xs text-gray-500">Upload a CSV or Excel file</p>
                </div>
              </div>
              <button onClick={resetFileImport} className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300">
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Download Template */}
              <button
                onClick={handleDownloadTemplate}
                className="w-full flex items-center gap-3 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl text-sm text-blue-700 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-all"
              >
                <Download size={16} />
                <span><strong>Download Template</strong> — see the expected format with sample data</span>
              </button>

              {/* Format Info */}
              <div className="text-xs text-gray-500 bg-gray-50 dark:bg-gray-800/50 p-3 rounded-xl border border-gray-200 dark:border-gray-700">
                <p className="font-bold text-gray-700 dark:text-gray-300 mb-1">Required columns:</p>
                <p><strong>Title</strong> (required), <strong>Email</strong> (required), Phone, Website, Value, Source, Next Activity, Labels (semicolon separated)</p>
                <p className="mt-1 text-gray-400">Supports: .csv, .xls, .xlsx — Max 1000 rows, 5MB</p>
              </div>

              {/* Drag & Drop / File Select */}
              {!importPreview && !fileImportJobId && (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleFileDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl p-8 text-center cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/50 dark:hover:border-indigo-600 dark:hover:bg-indigo-900/10 transition-all"
                >
                  <Upload size={32} className="mx-auto text-gray-400 mb-3" />
                  <p className="text-sm font-bold text-gray-700 dark:text-gray-300">
                    {importFile ? importFile.name : 'Drop your file here or click to browse'}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">CSV, XLS, or XLSX</p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.xls,.xlsx"
                    onChange={handleFileDrop}
                    className="hidden"
                  />
                </div>
              )}

              {/* Error */}
              {importError && (
                <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-sm text-red-600 dark:text-red-400">
                  <AlertTriangle size={16} />
                  {importError}
                </div>
              )}

              {/* Preview */}
              {importPreview && !fileImportJobId && (() => {
                const duplicateCount = importPreview.filter(r => r._duplicateReason).length;
                const importableCount = importPreview.length - duplicateCount;
                return (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-gray-700 dark:text-gray-300">
                      <CheckCircle size={14} className="inline text-green-500 mr-1" />
                      {importableCount} ready to import
                      {duplicateCount > 0 && (
                        <span className="ml-2 text-red-600 dark:text-red-400">
                          · {duplicateCount} duplicate{duplicateCount > 1 ? 's' : ''} (will be skipped)
                        </span>
                      )}
                      {isCheckingDuplicates && (
                        <span className="ml-2 text-gray-400 font-normal">
                          <Loader2 size={12} className="inline animate-spin mr-1" />
                          Checking for duplicates…
                        </span>
                      )}
                    </p>
                    <button
                      onClick={() => { setImportFile(null); setImportPreview(null); setImportError(''); }}
                      className="text-xs text-gray-500 hover:text-red-500 font-bold"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="max-h-48 overflow-auto rounded-xl border border-gray-200 dark:border-gray-700">
                    <table className="w-full text-xs">
                      <thead className="bg-gray-50 dark:bg-gray-800 sticky top-0">
                        <tr>
                          <th className="px-3 py-2 text-left font-bold text-gray-500">#</th>
                          <th className="px-3 py-2 text-left font-bold text-gray-500">Title</th>
                          <th className="px-3 py-2 text-left font-bold text-gray-500">Email</th>
                          <th className="px-3 py-2 text-left font-bold text-gray-500">Source</th>
                          <th className="px-3 py-2 text-left font-bold text-gray-500">Value</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importPreview.slice(0, 10).map((row, i) => {
                          const isDup = !!row._duplicateReason;
                          const dupLabel = row._duplicateReason === 'in-db' ? 'Already exists' : row._duplicateReason === 'in-file' ? 'Duplicate in file' : null;
                          return (
                          <tr key={i} className={`border-t border-gray-100 dark:border-gray-800 ${isDup ? 'bg-red-50 dark:bg-red-900/10' : ''}`}>
                            <td className="px-3 py-1.5 text-gray-400">{i + 1}</td>
                            <td className={`px-3 py-1.5 font-bold ${isDup ? 'text-red-700 dark:text-red-400 line-through' : 'text-gray-900 dark:text-gray-100'}`}>{row.title}</td>
                            <td className={`px-3 py-1.5 ${isDup ? 'text-red-700 dark:text-red-400' : 'text-gray-600 dark:text-gray-400'}`}>
                              <span className={isDup ? 'line-through' : ''}>{row.email || '-'}</span>
                              {isDup && (
                                <span className="ml-2 inline-block px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-900/40 text-[10px] font-bold text-red-700 dark:text-red-300 no-underline">
                                  {dupLabel}
                                </span>
                              )}
                            </td>
                            <td className={`px-3 py-1.5 ${isDup ? 'text-red-600/70 dark:text-red-400/70' : 'text-gray-600 dark:text-gray-400'}`}>{row.source || '-'}</td>
                            <td className={`px-3 py-1.5 ${isDup ? 'text-red-600/70 dark:text-red-400/70' : 'text-gray-600 dark:text-gray-400'}`}>{row.value || '-'}</td>
                          </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {importPreview.length > 10 && (
                      <p className="text-xs text-gray-400 text-center py-2">...and {importPreview.length - 10} more</p>
                    )}
                  </div>
                </div>
                );
              })()}

              {/* Job Progress */}
              {fileImportJobId && fileJobStatus && (
                <div className="bg-gray-50 dark:bg-gray-800/50 p-4 rounded-xl border border-gray-200 dark:border-gray-700 space-y-2">
                  <div className="flex items-center justify-between text-sm font-bold">
                    <span className="text-gray-700 dark:text-gray-300">Import Progress</span>
                    <span className="text-indigo-600">{fileJobStatus.progress || 0}%</span>
                  </div>
                  <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                    <div
                      className="bg-indigo-600 h-2 rounded-full transition-all"
                      style={{ width: `${fileJobStatus.progress || 0}%` }}
                    />
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Status: <span className="font-bold">{fileJobStatus.status}</span>
                    {fileJobStatus.result && ` — ${fileJobStatus.result.imported} imported, ${fileJobStatus.result.failed} failed${fileJobStatus.result.skippedDuplicates ? `, ${fileJobStatus.result.skippedDuplicates} skipped (duplicate email)` : ''}`}
                  </p>
                  {(fileJobStatus.status === 'completed' || fileJobStatus.status === 'failed') && (
                    <button onClick={resetFileImport} className="text-xs font-bold text-indigo-600 hover:text-indigo-700">
                      Done
                    </button>
                  )}
                </div>
              )}

              {fileImportJobId && !fileJobStatus && (
                <div className="flex items-center gap-2 text-sm text-gray-500">
                  <Loader2 size={14} className="animate-spin" />
                  Starting import...
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-6 bg-gray-50 dark:bg-gray-800/50 flex gap-3">
              {fileJobStatus?.status === 'completed' ? (
                <button
                  onClick={resetFileImport}
                  className="flex-1 px-4 py-3 bg-green-600 text-white rounded-xl text-sm font-bold hover:bg-green-700 shadow-lg shadow-green-200 transition-all flex items-center justify-center gap-2"
                >
                  <CheckCircle size={16} />
                  {fileJobStatus.result
                    ? `${fileJobStatus.result.imported} Imported${fileJobStatus.result.skippedDuplicates ? `, ${fileJobStatus.result.skippedDuplicates} Skipped` : ''} — Close`
                    : 'Import Complete — Close'}
                </button>
              ) : fileJobStatus?.status === 'failed' ? (
                <>
                  <button
                    onClick={resetFileImport}
                    className="flex-1 px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-bold text-gray-600 dark:text-gray-400 hover:bg-white dark:hover:bg-gray-800 transition-all"
                  >
                    Close
                  </button>
                  <button
                    onClick={() => { setFileImportJobId(null); handleFileImport(); }}
                    className="flex-1 px-4 py-3 bg-red-600 text-white rounded-xl text-sm font-bold hover:bg-red-700 transition-all flex items-center justify-center gap-2"
                  >
                    Retry Import
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={resetFileImport}
                    className="flex-1 px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-bold text-gray-600 dark:text-gray-400 hover:bg-white dark:hover:bg-gray-800 transition-all"
                  >
                    Cancel
                  </button>
                  {(() => {
                    const importableCount = (importPreview || []).filter(r => !r._duplicateReason).length;
                    return (
                      <button
                        onClick={handleFileImport}
                        disabled={!importableCount || !!fileImportJobId || bulkImport.isPending || isCheckingDuplicates}
                        className="flex-1 px-4 py-3 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        {bulkImport.isPending && <Loader2 size={14} className="animate-spin" />}
                        {bulkImport.isPending
                          ? 'Importing...'
                          : importableCount === 0
                          ? 'No new leads to import'
                          : `Import ${importableCount} Lead${importableCount > 1 ? 's' : ''}`}
                      </button>
                    );
                  })()}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bulk Add to Pipeline Modal */}
      {isBulkPipelineModalOpen && (() => {
        const selectedPipeline = (pipelines || []).find(p => (p._id || p.id)?.toString() === bulkPipelineId?.toString());
        const stages = selectedPipeline?.stages || [];
        const eligibleCount = bulkEligibilityPreview.eligible.length;
        const skippedCount = selectedLeadIds.size - eligibleCount;
        const isResultView = !!bulkAddResult;
        const canConfirm = !!bulkPipelineId && !!bulkStageId && eligibleCount > 0 && !isBulkAddingToPipeline;

        return (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[100] p-4" onClick={isBulkAddingToPipeline ? undefined : closeBulkPipelineModal}>
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-900/30 rounded-xl flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                    <Layout size={20} />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100">
                    {isResultView ? 'Done' : `Add ${selectedLeadIds.size} lead${selectedLeadIds.size > 1 ? 's' : ''} to pipeline`}
                  </h3>
                </div>
                <button
                  onClick={closeBulkPipelineModal}
                  disabled={isBulkAddingToPipeline}
                  className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 disabled:opacity-40"
                >
                  <X size={20} />
                </button>
              </div>

              {!isResultView && (
                <div className="p-6 space-y-5">
                  {/* Eligibility preview */}
                  <div className="flex items-center gap-2 p-3 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800 rounded-xl text-xs">
                    <Info size={14} className="text-indigo-600 dark:text-indigo-400 flex-shrink-0" />
                    <span className="text-indigo-700 dark:text-indigo-300 font-semibold">
                      {eligibleCount} will be added
                      {skippedCount > 0 && <span className="text-gray-500 dark:text-gray-400 font-normal"> · {skippedCount} skipped (already in a pipeline)</span>}
                    </span>
                  </div>

                  {/* Pipeline selector */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">Pipeline</label>
                    <Select
                      value={bulkPipelineId || undefined}
                      onChange={handleBulkPipelineSelect}
                      placeholder="Select a pipeline"
                      className="w-full"
                      size="large"
                      options={(pipelines || []).map(p => ({
                        value: (p._id || p.id)?.toString(),
                        label: p.name,
                      }))}
                      notFoundContent={<span className="text-xs italic text-gray-400">No pipelines found</span>}
                    />
                  </div>

                  {/* Stage selector */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">Initial stage</label>
                    <Select
                      value={bulkStageId || undefined}
                      onChange={setBulkStageId}
                      placeholder={bulkPipelineId ? 'Select a stage' : 'Pick a pipeline first'}
                      className="w-full"
                      size="large"
                      disabled={!bulkPipelineId}
                      options={stages.map(s => ({
                        value: (s._id || s.id)?.toString(),
                        label: s.name,
                      }))}
                    />
                  </div>

                  {eligibleCount === 0 && selectedLeadIds.size > 0 && (
                    <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl text-xs">
                      <AlertTriangle size={14} className="text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                      <span className="text-amber-700 dark:text-amber-300">
                        All selected leads are already in a pipeline. Nothing to add.
                      </span>
                    </div>
                  )}
                </div>
              )}

              {isResultView && (
                <div className="p-6 space-y-3">
                  <div className="flex items-center gap-3 p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl">
                    <CheckCircle size={20} className="text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                    <div className="text-sm">
                      <div className="font-bold text-emerald-700 dark:text-emerald-300">
                        {bulkAddResult.added} lead{bulkAddResult.added === 1 ? '' : 's'} added
                      </div>
                      {selectedPipeline && (
                        <div className="text-xs text-emerald-600/80 dark:text-emerald-400/80">
                          To {selectedPipeline.name}
                        </div>
                      )}
                    </div>
                  </div>
                  {bulkAddResult.skipped > 0 && (
                    <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-xl">
                      <Info size={20} className="text-gray-500 dark:text-gray-400 flex-shrink-0" />
                      <div className="text-sm">
                        <div className="font-bold text-gray-700 dark:text-gray-300">
                          {bulkAddResult.skipped} skipped
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          Already in a pipeline
                        </div>
                      </div>
                    </div>
                  )}
                  {bulkAddResult.failed > 0 && (
                    <div className="flex items-center gap-3 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl">
                      <XCircle size={20} className="text-red-600 dark:text-red-400 flex-shrink-0" />
                      <div className="text-sm">
                        <div className="font-bold text-red-700 dark:text-red-300">
                          {bulkAddResult.failed} failed
                        </div>
                        <div className="text-xs text-red-600/80 dark:text-red-400/80">
                          These leads could not be added. Please try again.
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="p-6 bg-gray-50 dark:bg-gray-800/50 flex items-center justify-end gap-3">
                {!isResultView ? (
                  <>
                    <button
                      onClick={closeBulkPipelineModal}
                      disabled={isBulkAddingToPipeline}
                      className="px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-bold text-gray-600 dark:text-gray-400 hover:bg-white dark:hover:bg-gray-800 transition-all disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleBulkAddToPipeline}
                      disabled={!canConfirm}
                      className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isBulkAddingToPipeline && <Loader2 size={14} className="animate-spin" />}
                      {isBulkAddingToPipeline ? 'Adding…' : `Add ${eligibleCount} to pipeline`}
                    </button>
                  </>
                ) : (
                  <button
                    onClick={closeBulkPipelineModal}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl transition-all"
                  >
                    Done
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        );
      })()}

      {/* Pipeline Selection Modal */}
      {isPipelineModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
                  <Layout size={20} />
                </div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100">Select Pipeline</h3>
              </div>
              <button onClick={() => setIsPipelineModalOpen(false)} className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-3">
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">Choose which pipeline to add <span className="font-bold text-gray-900 dark:text-gray-100">{selectedLeadForPipeline?.title}</span> to.</p>
              {(pipelines || []).map(pipeline => {
                const pid = (pipeline._id || pipeline.id)?.toString();
                return (
                <button
                  key={pid}
                  onClick={() => handleAddToPipeline(pid)}
                  disabled={!!addingToPipelineId}
                  className="w-full flex items-center justify-between p-4 border border-gray-200 dark:border-gray-700 rounded-xl hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-all group disabled:opacity-50"
                >
                  <span className="font-bold text-gray-700 dark:text-gray-300 group-hover:text-indigo-600">{pipeline.name}</span>
                  {addingToPipelineId === pid ? <Loader2 size={18} className="animate-spin text-indigo-600" /> : <ChevronRight size={18} className="text-gray-300 dark:text-gray-600 group-hover:text-indigo-600" />}
                </button>
              );
              })}
              {pipelines.length === 0 && (
                <p className="text-center py-4 text-gray-400 dark:text-gray-500 text-sm italic">No pipelines found. Please create one in settings.</p>
              )}
            </div>
            <div className="p-6 bg-gray-50 dark:bg-gray-800/50">
              <button
                onClick={() => setIsPipelineModalOpen(false)}
                className="w-full px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-bold text-gray-600 dark:text-gray-400 hover:bg-white dark:hover:bg-gray-800 transition-all"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <PipelineLeadDetailModal
        lead={selectedLeadForDetail}
        teamId={teamId}
        onClose={() => setSelectedLeadForDetail(null)}
        onUpdate={handleUpdateLead}
        onMarkStatus={handleMarkLeadStatus}
        isMarkingStatus={markLeadStatus.isPending}
        onConvertToDeal={(lead) => {
          setSelectedLeadForDetail(null);
          setSelectedLeadForPipeline(lead);
          setIsPipelineModalOpen(true);
        }}
      />
    </div>
  );
};

export const PipelineView = ({ teamId, projectId }) => {
  const { data: pipelines = [], isLoading } = usePipelines(teamId, projectId);
  const [selectedPipelineId, setSelectedPipelineId] = useState('');
  const [selectedLeadForDetail, setSelectedLeadForDetail] = useState(null);
  const [isPipelineModalOpen, setIsPipelineModalOpen] = useState(false);
  const [selectedLeadForPipeline, setSelectedLeadForPipeline] = useState(null);
  const [statusFilter, setStatusFilter] = useState('active');
  const [quickAddStageId, setQuickAddStageId] = useState(null);
  const [quickAddTitle, setQuickAddTitle] = useState('');
  const [quickAddEmail, setQuickAddEmail] = useState('');
  const quickAddRef = useRef(null);
  const quickAddEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(quickAddEmail.trim());

  // Filter states
  const [pSearchQuery, setPSearchQuery] = useState('');
  const [pSelectedLabel, setPSelectedLabel] = useState(null);
  const [pSelectedOwner, setPSelectedOwner] = useState(null);
  const [pSelectedSource, setPSelectedSource] = useState(null);
  const [pLabelDropdownOpen, setPLabelDropdownOpen] = useState(false);
  const [pOwnerDropdownOpen, setPOwnerDropdownOpen] = useState(false);
  const [pSourceDropdownOpen, setPSourceDropdownOpen] = useState(false);
  const pLabelDropdownRef = useRef(null);
  const pOwnerDropdownRef = useRef(null);
  const pSourceDropdownRef = useRef(null);

  // Close filter dropdowns on outside click
  useEffect(() => {
    const handler = (e) => {
      if (pLabelDropdownRef.current && !pLabelDropdownRef.current.contains(e.target)) setPLabelDropdownOpen(false);
      if (pOwnerDropdownRef.current && !pOwnerDropdownRef.current.contains(e.target)) setPOwnerDropdownOpen(false);
      if (pSourceDropdownRef.current && !pSourceDropdownRef.current.contains(e.target)) setPSourceDropdownOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Fetch filter options
  const { data: pFilterOptions } = useLeadFilterOptions(teamId, projectId);
  const pAllLabels = pFilterOptions?.labels || [];
  const pAllSources = pFilterOptions?.sources || [];

  // Auto-select first pipeline when data loads
  useEffect(() => {
    if (pipelines.length > 0 && !selectedPipelineId) {
      setSelectedPipelineId((pipelines[0]._id || pipelines[0].id)?.toString());
    }
    // If the selected pipeline no longer exists in the list, reset to first
    if (pipelines.length > 0 && selectedPipelineId && !pipelines.find(p => (p._id || p.id)?.toString() === selectedPipelineId)) {
      setSelectedPipelineId((pipelines[0]._id || pipelines[0].id)?.toString());
    }
  }, [pipelines, selectedPipelineId]);

  const selectedPipeline = pipelines.find(p => (p._id || p.id)?.toString() === selectedPipelineId) || pipelines[0];
  const effectivePipelineId = selectedPipelineId || (pipelines[0]?._id || pipelines[0]?.id)?.toString() || '';
  const moveLead = useMoveLead(teamId, effectivePipelineId, projectId);
  const createLeadForStage = useCreateLead(teamId);
  const updateLeadMutation = useUpdateLead(teamId);
  const markLeadStatus = useMarkLeadStatus(teamId);
  const { data: teamMembers = [] } = useTeamMembers(teamId);
  const memberMap = useMemo(() => {
    const map = {};
    teamMembers.forEach(m => {
      const uid = (m.userId?._id || m.userId)?.toString();
      if (uid) map[uid] = m;
    });
    return map;
  }, [teamMembers]);

  // Client-side filtering for pipeline leads
  const hasActiveFilters = pSearchQuery || pSelectedLabel || pSelectedOwner || pSelectedSource;
  const filterLeads = useCallback((leads) => {
    if (!hasActiveFilters) return leads;
    return (leads || []).filter(lead => {
      if (pSearchQuery) {
        const q = pSearchQuery.toLowerCase();
        const matchesSearch = (lead.title || '').toLowerCase().includes(q) ||
          (lead.email || '').toLowerCase().includes(q) ||
          (lead.phone || '').toLowerCase().includes(q) ||
          (lead.website || '').toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }
      if (pSelectedLabel) {
        if (!(lead.labels || []).some(l => l.toLowerCase() === pSelectedLabel.toLowerCase())) return false;
      }
      if (pSelectedOwner) {
        if ((lead.ownerId || '').toString() !== pSelectedOwner) return false;
      }
      if (pSelectedSource) {
        if ((lead.source || '') !== pSelectedSource) return false;
      }
      return true;
    });
  }, [pSearchQuery, pSelectedLabel, pSelectedOwner, pSelectedSource, hasActiveFilters]);

  const openQuickAdd = (stageId) => {
    setQuickAddStageId(stageId);
    setQuickAddTitle('');
    setQuickAddEmail('');
    setTimeout(() => quickAddRef.current?.focus(), 50);
  };

  const cancelQuickAdd = () => {
    setQuickAddStageId(null);
    setQuickAddTitle('');
    setQuickAddEmail('');
  };

  const submitQuickAdd = () => {
    const title = quickAddTitle.trim();
    const email = quickAddEmail.trim();
    if (!title) {
      toast.error('Lead name is required');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error('A valid email is required');
      return;
    }
    const stageId = quickAddStageId;
    cancelQuickAdd();
    createLeadForStage.mutate({ title, email, source: 'Manually created' }, {
      onSuccess: (newLead) => {
        const leadId = (newLead._id || newLead.id)?.toString();
        if (!leadId || !stageId) return;
        moveLead.mutate({ leadId, fromStageId: null, toStageId: stageId, newPosition: 0, leadData: newLead });
        toast.success('Lead created');
      },
      onError: (err) => toast.error(err.message || 'Failed to create lead'),
    });
  };

  // Fetch won/lost leads only when the respective filter is active — scoped to the current project, server-paginated 10 at a time
  const statusQueryFilter = (statusFilter === 'won' || statusFilter === 'lost') ? { status: statusFilter } : {};
  const {
    data: statusLeadsData,
    fetchNextPage: fetchNextStatusPage,
    hasNextPage: hasNextStatusPage,
    isFetchingNextPage: isFetchingNextStatusPage,
    isLoading: isLoadingStatus,
  } = useLeads(
    statusFilter !== 'active' ? teamId : null,
    statusQueryFilter,
    projectId || null,
    10
  );

  const filteredStatusLeads = useMemo(() => {
    if (statusFilter === 'active') return [];
    if (!statusLeadsData?.pages) return [];
    return statusLeadsData.pages.flatMap(page => page.leads);
  }, [statusFilter, statusLeadsData]);

  // Infinite scroll: load more rows when the user nears the bottom of the won/lost table
  const statusScrollRef = useRef(null);
  const handleStatusScroll = useCallback(() => {
    const el = statusScrollRef.current;
    if (!el || !hasNextStatusPage || isFetchingNextStatusPage) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 200) {
      fetchNextStatusPage();
    }
  }, [hasNextStatusPage, isFetchingNextStatusPage, fetchNextStatusPage]);

  // Format value for display
  const formatValue = useCallback((value) => {
    if (!value && value !== 0) return null;
    if (typeof value === 'string') return value.startsWith('$') ? value : `$${value}`;
    return `$${value.toLocaleString()}`;
  }, []);

  const handleUpdateLead = useCallback((updatedLead) => {
    const leadId = updatedLead._id || updatedLead.id;
    updateLeadMutation.mutate({ leadId, data: updatedLead }, {
      onSuccess: (result) => { setSelectedLeadForDetail(result); toast.success('Lead updated'); },
      onError: (err) => toast.error(err.message || 'Failed to update lead'),
    });
  }, [updateLeadMutation]);

  const handleMarkStatus = useCallback(({ leadId, status, lostReason }) => {
    markLeadStatus.mutate({ leadId, status, lostReason }, {
      onSuccess: () => { setSelectedLeadForDetail(null); toast.success(`Lead marked as ${status}`); },
      onError: (err) => toast.error(err.message || 'Failed to update status'),
    });
  }, [markLeadStatus]);

  const queryClientPipeline = useQueryClient();

  const handleAddToPipeline = async (pipelineId) => {
    if (!selectedLeadForPipeline) return;
    const leadId = (selectedLeadForPipeline._id || selectedLeadForPipeline.id || selectedLeadForPipeline.leadId)?.toString();
    const wasClosed = selectedLeadForPipeline.status === 'won' || selectedLeadForPipeline.status === 'lost';
    const pipeline = pipelines.find(p => (p._id || p.id)?.toString() === pipelineId?.toString());
    if (pipeline && pipeline.stages?.length > 0) {
      const firstStageId = (pipeline.stages[0]._id || pipeline.stages[0].id)?.toString();
      if (!leadId || !firstStageId) {
        toast.error(!firstStageId ? 'Pipeline data is corrupted (stage missing id) — contact admin' : 'Lead is missing an id');
        setIsPipelineModalOpen(false);
        setSelectedLeadForPipeline(null);
        setSelectedLeadForDetail(null);
        return;
      }
      try {
        const { apiFetch } = await import('@/lib/api');

        // Reopen the lead first if it was previously won/lost.
        if (wasClosed) {
          const reopenRes = await apiFetch(`/api/teams/${teamId}/leads/${leadId}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'open' }),
          });
          if (!reopenRes.ok) {
            const err = await reopenRes.json().catch(() => ({}));
            toast.error(err.message || 'Failed to reopen lead');
            setIsPipelineModalOpen(false);
            setSelectedLeadForPipeline(null);
            setSelectedLeadForDetail(null);
            return;
          }
        }

        const res = await apiFetch(`/api/teams/${teamId}/pipelines/${pipelineId}/move`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ leadId, fromStageId: null, toStageId: firstStageId, newPosition: 0 }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          console.error('Add to pipeline failed:', err);
          toast.error(err.message || 'Failed to add lead to pipeline');
        } else {
          // Switch to the target pipeline so the user can see the newly added lead
          setSelectedPipelineId(pipelineId?.toString());
          if (wasClosed) {
            setStatusFilter('active');
            toast.success('Lead reopened and added to pipeline');
          }
          await queryClientPipeline.invalidateQueries({ queryKey: ['pipelines', teamId] });
          queryClientPipeline.invalidateQueries({ queryKey: ['leads', teamId] });
          queryClientPipeline.invalidateQueries({ queryKey: ['leads-paged', teamId] });
        }
      } catch (err) {
        console.error('Failed to add to pipeline:', err);
        toast.error('Failed to add lead to pipeline');
      }
    }
    setIsPipelineModalOpen(false);
    setSelectedLeadForPipeline(null);
    setSelectedLeadForDetail(null);
  };

  const onDragEnd = (result) => {
    const { source, destination, draggableId } = result;

    if (!destination) return;
    if (source.droppableId === destination.droppableId && source.index === destination.index) return;

    const fromStageId = source.droppableId;
    const toStageId = destination.droppableId;

    // Fire optimistic mutation
    moveLead.mutate({
      leadId: draggableId,
      fromStageId,
      toStageId,
      newPosition: destination.index,
    });
  };

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <Loader2 size={32} className="animate-spin text-indigo-400" />
      </div>
    );
  }

  const labelColorMap = {
    hot: 'bg-rose-500 text-white',
    cold: 'bg-blue-500 text-white',
    warm: 'bg-amber-400 text-white',
    priority: 'bg-orange-500 text-white',
    new: 'bg-emerald-500 text-white',
    vip: 'bg-purple-500 text-white',
  };

  // Stage color mapping for visual distinction
  const stageColors = [
    { bg: 'bg-blue-500', light: 'bg-blue-50 dark:bg-blue-950/40', text: 'text-blue-600 dark:text-blue-400', border: 'border-blue-200 dark:border-blue-800' },
    { bg: 'bg-violet-500', light: 'bg-violet-50 dark:bg-violet-950/40', text: 'text-violet-600 dark:text-violet-400', border: 'border-violet-200 dark:border-violet-800' },
    { bg: 'bg-amber-500', light: 'bg-amber-50 dark:bg-amber-950/40', text: 'text-amber-600 dark:text-amber-400', border: 'border-amber-200 dark:border-amber-800' },
    { bg: 'bg-rose-500', light: 'bg-rose-50 dark:bg-rose-950/40', text: 'text-rose-600 dark:text-rose-400', border: 'border-rose-200 dark:border-rose-800' },
    { bg: 'bg-emerald-500', light: 'bg-emerald-50 dark:bg-emerald-950/40', text: 'text-emerald-600 dark:text-emerald-400', border: 'border-emerald-200 dark:border-emerald-800' },
    { bg: 'bg-cyan-500', light: 'bg-cyan-50 dark:bg-cyan-950/40', text: 'text-cyan-600 dark:text-cyan-400', border: 'border-cyan-200 dark:border-cyan-800' },
    { bg: 'bg-pink-500', light: 'bg-pink-50 dark:bg-pink-950/40', text: 'text-pink-600 dark:text-pink-400', border: 'border-pink-200 dark:border-pink-800' },
    { bg: 'bg-indigo-500', light: 'bg-indigo-50 dark:bg-indigo-950/40', text: 'text-indigo-600 dark:text-indigo-400', border: 'border-indigo-200 dark:border-indigo-800' },
  ];

  return (
    <div className="p-6 md:p-8 space-y-6 relative flex flex-col bg-gradient-to-br from-gray-50/50 via-white to-indigo-50/30 dark:from-gray-950 dark:via-gray-950 dark:to-gray-900" style={{ height: 'calc(100vh - 64px)' }}>
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200/50 dark:shadow-indigo-900/30">
              <Layout size={20} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-gray-900 dark:text-gray-100 tracking-tight">Pipeline</h1>
              <p className="text-xs text-gray-400 dark:text-gray-500 font-medium">Track leads across every stage</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Status Filter Tabs */}
          <div className="flex items-center bg-white dark:bg-gray-800 rounded-xl p-1 shadow-sm border border-gray-200/60 dark:border-gray-700/60">
            {[
              { key: 'active', label: 'Active', icon: Target },
              { key: 'won', label: 'Won', icon: CheckCircle },
              { key: 'lost', label: 'Lost', icon: XCircle },
            ].map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setStatusFilter(key)}
                className={cn(
                  "flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all duration-200",
                  statusFilter === key
                    ? key === 'won'
                      ? "bg-emerald-500 text-white shadow-md shadow-emerald-200/50 dark:shadow-emerald-900/30"
                      : key === 'lost'
                        ? "bg-red-500 text-white shadow-md shadow-red-200/50 dark:shadow-red-900/30"
                        : "bg-indigo-500 text-white shadow-md shadow-indigo-200/50 dark:shadow-indigo-900/30"
                    : "text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                )}
              >
                <Icon size={13} />
                {label}
              </button>
            ))}
          </div>

          {/* Pipeline Dropdown */}
          <Select
            showSearch
            filterOption={(input, option) => (option?.children ?? option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
            value={effectivePipelineId || undefined}
            onChange={(val) => setSelectedPipelineId(val)}
            placeholder="Select pipeline"
            className="min-w-[180px]"
            size="large"
          >
            {pipelines.map((pipeline) => {
              const id = (pipeline._id || pipeline.id)?.toString();
              return (
                <Select.Option key={id} value={id}>
                  {pipeline.name}
                </Select.Option>
              );
            })}
          </Select>
        </div>
      </div>

      {/* Filters Bar */}
      {statusFilter === 'active' && (
        <div className="flex items-center gap-2 flex-wrap">
          {/* Search */}
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500" />
            <input
              value={pSearchQuery}
              onChange={e => setPSearchQuery(e.target.value)}
              placeholder="Search leads..."
              className="pl-8 pr-3 py-1.5 text-xs font-medium bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400 dark:text-gray-200 dark:placeholder-gray-500 w-[180px] transition-all"
            />
            {pSearchQuery && (
              <button onClick={() => setPSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                <X size={12} />
              </button>
            )}
          </div>

          {/* Labels filter */}
          <div className="relative" ref={pLabelDropdownRef}>
            <button
              onClick={() => { setPLabelDropdownOpen(v => !v); setPOwnerDropdownOpen(false); setPSourceDropdownOpen(false); }}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 border rounded-lg text-xs font-bold transition-colors",
                pSelectedLabel
                  ? "border-indigo-400 text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 dark:border-indigo-500 dark:text-indigo-400"
                  : "border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
              )}
            >
              <Tag size={14} className={pSelectedLabel ? "text-indigo-500" : "text-gray-400 dark:text-gray-500"} />
              {pSelectedLabel || 'All labels'}
              <ChevronDown size={14} />
            </button>
            {pLabelDropdownOpen && (
              <div className="absolute left-0 top-full mt-1.5 z-50 min-w-[160px] max-h-[280px] overflow-y-auto bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl">
                <button onClick={() => { setPSelectedLabel(null); setPLabelDropdownOpen(false); }} className={cn("w-full text-left px-4 py-2 text-xs font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors", !pSelectedLabel && "text-indigo-600")}>
                  All labels
                </button>
                {pAllLabels.length === 0 && <div className="px-4 py-2 text-xs text-gray-400">No labels yet</div>}
                {pAllLabels.map(label => (
                  <button key={label} onClick={() => { setPSelectedLabel(label); setPLabelDropdownOpen(false); }} className={cn("w-full text-left px-4 py-2 text-xs font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors", pSelectedLabel === label && "text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20")}>
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Owner filter */}
          <div className="relative" ref={pOwnerDropdownRef}>
            <button
              onClick={() => { setPOwnerDropdownOpen(v => !v); setPLabelDropdownOpen(false); setPSourceDropdownOpen(false); }}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 border rounded-lg text-xs font-bold transition-colors",
                pSelectedOwner
                  ? "border-indigo-400 text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 dark:border-indigo-500 dark:text-indigo-400"
                  : "border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
              )}
            >
              <User size={14} className={pSelectedOwner ? "text-indigo-500" : "text-gray-400 dark:text-gray-500"} />
              {pSelectedOwner ? (teamMembers.find(m => (m.userId?._id || m.userId)?.toString() === pSelectedOwner)?.user?.firstName || 'Owner') : 'All owners'}
              <ChevronDown size={14} />
            </button>
            {pOwnerDropdownOpen && (
              <div className="absolute left-0 top-full mt-1.5 z-50 min-w-[180px] bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl">
                <div className="max-h-[280px] overflow-y-auto">
                  <button onClick={() => { setPSelectedOwner(null); setPOwnerDropdownOpen(false); }} className={cn("w-full text-left px-4 py-2 text-xs font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors", !pSelectedOwner && "text-indigo-600")}>
                    All owners
                  </button>
                  {teamMembers.map(member => {
                    const memberId = (member.userId?._id || member.userId)?.toString();
                    const name = [member.user?.firstName, member.user?.lastName].filter(p => p && p.trim() !== '-').join(' ') || member.user?.email || 'Unknown';
                    return (
                      <button key={memberId} onClick={() => { setPSelectedOwner(memberId); setPOwnerDropdownOpen(false); }} className={cn("w-full text-left px-4 py-2 text-xs font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors", pSelectedOwner === memberId && "text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20")}>
                        {name}
                      </button>
                    );
                  })}
                  {teamMembers.length === 0 && <div className="px-4 py-2 text-xs text-gray-400">No members</div>}
                </div>
              </div>
            )}
          </div>

          {/* Source filter */}
          <div className="relative" ref={pSourceDropdownRef}>
            <button
              onClick={() => { setPSourceDropdownOpen(v => !v); setPLabelDropdownOpen(false); setPOwnerDropdownOpen(false); }}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 border rounded-lg text-xs font-bold transition-colors",
                pSelectedSource
                  ? "border-indigo-400 text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 dark:border-indigo-500 dark:text-indigo-400"
                  : "border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
              )}
            >
              <Globe size={14} className={pSelectedSource ? "text-indigo-500" : "text-gray-400 dark:text-gray-500"} />
              {pSelectedSource || 'All sources'}
              <ChevronDown size={14} />
            </button>
            {pSourceDropdownOpen && (
              <div className="absolute left-0 top-full mt-1.5 z-50 min-w-[180px] bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl">
                <div className="max-h-[280px] overflow-y-auto">
                  <button onClick={() => { setPSelectedSource(null); setPSourceDropdownOpen(false); }} className={cn("w-full text-left px-4 py-2 text-xs font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors", !pSelectedSource && "text-indigo-600")}>
                    All sources
                  </button>
                  {pAllSources.map(source => (
                    <button key={source} onClick={() => { setPSelectedSource(source); setPSourceDropdownOpen(false); }} className={cn("w-full text-left px-4 py-2 text-xs font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors", pSelectedSource === source && "text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20")}>
                      {source}
                    </button>
                  ))}
                  {pAllSources.length === 0 && <div className="px-4 py-2 text-xs text-gray-400">No sources</div>}
                </div>
              </div>
            )}
          </div>

          {/* Clear all filters */}
          {hasActiveFilters && (
            <button
              onClick={() => { setPSearchQuery(''); setPSelectedLabel(null); setPSelectedOwner(null); setPSelectedSource(null); }}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
            >
              <X size={13} />
              Clear filters
            </button>
          )}
        </div>
      )}

      {statusFilter === 'active' ? (
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-5 overflow-x-scroll overflow-y-hidden pb-4 -mx-2 px-2 flex-1 min-h-0">
          {selectedPipeline?.stages.map((stage, stageIndex) => {
            const stageId = (stage._id || stage.id)?.toString();
            const color = stageColors[stageIndex % stageColors.length];
            const filteredLeads = filterLeads(stage.leads);
            const leadsCount = filteredLeads?.length || 0;
            return (
            // @ts-ignore
            <Droppable key={stageId} droppableId={stageId}>
              {(provided, snapshot) => (
                <div
                  {...provided.droppableProps}
                  ref={provided.innerRef}
                  className={cn(
                    "rounded-2xl p-3 h-full w-[290px] flex flex-col flex-shrink-0 transition-colors duration-200",
                    snapshot.isDraggingOver
                      ? "bg-indigo-50/80 dark:bg-indigo-950/30 ring-2 ring-indigo-400/30 dark:ring-indigo-500/20"
                      : "bg-gray-100/60 dark:bg-gray-800/40"
                  )}
                >
                  {/* Stage Header */}
                  <div className="flex items-center justify-between mb-3 px-1">
                    <div className="flex items-center gap-2.5">
                      <div className={cn("w-6 h-6 rounded-lg flex items-center justify-center", color.bg)}>
                        <Target size={12} className="text-white" />
                      </div>
                      <h3 className="font-bold text-gray-700 dark:text-gray-300 uppercase text-[11px] tracking-wider">{stage.name}</h3>
                    </div>
                    <span className={cn("text-[11px] font-extrabold px-2 py-0.5 rounded-md", color.light, color.text)}>
                      = {leadsCount}
                    </span>
                  </div>

                  {/* Quick Add */}
                  {quickAddStageId === stageId && (
                    <div className="mb-3 bg-white dark:bg-gray-900 rounded-xl p-3 shadow-md border border-indigo-200 dark:border-indigo-800 animate-in slide-in-from-top-2">
                      <input
                        ref={quickAddRef}
                        value={quickAddTitle}
                        onChange={e => setQuickAddTitle(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') submitQuickAdd(); if (e.key === 'Escape') cancelQuickAdd(); }}
                        placeholder="Lead name (required)"
                        className="w-full px-3 py-2 text-sm font-medium bg-gray-50 dark:bg-gray-800 border-0 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/30 dark:text-gray-100 dark:placeholder-gray-500 transition-all"
                      />
                      <input
                        type="email"
                        value={quickAddEmail}
                        onChange={e => setQuickAddEmail(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') submitQuickAdd(); if (e.key === 'Escape') cancelQuickAdd(); }}
                        placeholder="Email (required)"
                        className="w-full mt-2 px-3 py-2 text-sm font-medium bg-gray-50 dark:bg-gray-800 border-0 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500/30 dark:text-gray-100 dark:placeholder-gray-500 transition-all"
                      />
                      <div className="flex items-center gap-2 mt-2.5">
                        <button
                          onClick={submitQuickAdd}
                          disabled={createLeadForStage.isPending || !quickAddTitle.trim() || !quickAddEmailValid}
                          className="flex-1 px-3 py-1.5 bg-indigo-500 text-white text-xs font-bold rounded-lg hover:bg-indigo-600 disabled:opacity-40 transition-all shadow-sm"
                        >
                          {createLeadForStage.isPending ? 'Adding...' : 'Add Lead'}
                        </button>
                        <button
                          onClick={cancelQuickAdd}
                          className="px-3 py-1.5 text-xs font-bold text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Cards */}
                  <div className="space-y-2.5 flex-1 overflow-y-auto min-h-0" style={{ scrollbarWidth: 'thin' }}>
                    {filteredLeads && filteredLeads.length > 0 ? (
                      filteredLeads.map((lead, index) => {
                        const leadId = (lead._id || lead.id)?.toString();
                        const ownerInfo = lead.ownerId ? memberMap[lead.ownerId.toString()] : null;
                        const ownerInitials = ownerInfo?.user ? `${ownerInfo.user.firstName?.[0] || ''}${ownerInfo.user.lastName?.[0] || ''}`.toUpperCase() : null;
                        const ownerAvatar = ownerInfo?.user?.avatarUrl;
                        const ownerName = ownerInfo?.user ? cleanName(ownerInfo.user.firstName, ownerInfo.user.lastName) : null;
                        return (
                        // @ts-ignore
                        <Draggable key={leadId} draggableId={leadId} index={index}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              onClick={() => setSelectedLeadForDetail(lead)}
                              className={cn(
                                "bg-white dark:bg-gray-900 rounded-xl border border-gray-200/80 dark:border-gray-700/80 cursor-pointer group relative overflow-hidden",
                                "transition-shadow transition-[border-color] duration-150",
                                snapshot.isDragging
                                  ? "shadow-2xl ring-2 ring-indigo-400/30 border-indigo-400"
                                  : "shadow-sm hover:shadow-lg hover:border-indigo-300 dark:hover:border-indigo-700"
                              )}
                            >
                              <div className="p-3.5">
                                {/* Row 1: Avatar + Name + Label badge */}
                                <div className="flex items-start gap-3">
                                  <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center text-white text-xs font-black flex-shrink-0 shadow-sm", color.bg)}>
                                    {(lead.title || '?')[0].toUpperCase()}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                      <h4 className="text-[13px] font-bold text-gray-800 dark:text-gray-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors leading-snug truncate">{lead.title}</h4>
                                      {(lead.labels || []).length > 0 && (
                                        <div className="flex gap-1 flex-shrink-0">
                                          {(lead.labels || []).map((label, idx) => (
                                            <span key={idx} className={cn(
                                              "px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap",
                                              labelColorMap[label.toLowerCase()] || 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                                            )}>
                                              {label}
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                    {lead.source && (
                                      <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5 truncate">{lead.source}</p>
                                    )}
                                  </div>
                                </div>
                                {/* Next Activity */}
                                {lead.nextActivity && (
                                  <div className="flex items-center gap-2 mt-2.5 px-2.5 py-1.5 bg-indigo-50 dark:bg-indigo-950/30 rounded-lg border border-indigo-100 dark:border-indigo-900/40">
                                    <ActivityIcon size={12} className="text-indigo-500 dark:text-indigo-400 flex-shrink-0" />
                                    <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 truncate">{lead.nextActivity}</span>
                                  </div>
                                )}

                                {/* Follow-up */}
                                {lead.followUp?.status && (() => {
                                  const fu = lead.followUp;
                                  const scheduled = fu.scheduledAt ? new Date(fu.scheduledAt) : null;
                                  const timeLabel = scheduled
                                    ? scheduled.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
                                    : null;
                                  const isOverdue = fu.status === 'missed' || (fu.status === 'pending' && scheduled && scheduled.getTime() < Date.now());
                                  if (fu.status === 'completed') {
                                    const completedLabel = fu.completedAt
                                      ? new Date(fu.completedAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
                                      : null;
                                    return (
                                      <div className="flex items-center gap-2 mt-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40">
                                        <Bell size={11} className="text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                                        <CheckCircle size={11} className="text-emerald-600 dark:text-emerald-400 flex-shrink-0 -ml-1" />
                                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wide">Done</span>
                                        {completedLabel && <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 truncate">{completedLabel}</span>}
                                      </div>
                                    );
                                  }
                                  if (isOverdue) {
                                    return (
                                      <div className="flex items-center gap-2 mt-1.5 px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-900/40">
                                        <AlertTriangle size={11} className="text-red-600 dark:text-red-400 flex-shrink-0" />
                                        <span className="text-[10px] font-bold text-red-700 dark:text-red-300 uppercase tracking-wide">Missed</span>
                                        {timeLabel && <span className="text-[10px] font-semibold text-red-600 dark:text-red-400 truncate">{timeLabel}</span>}
                                      </div>
                                    );
                                  }
                                  if (fu.status === 'pending' && timeLabel) {
                                    return (
                                      <div className="flex items-center gap-2 mt-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/40">
                                        <Bell size={11} className="text-amber-600 dark:text-amber-400 flex-shrink-0" />
                                        <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 uppercase tracking-wide">Active</span>
                                        <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 truncate">{timeLabel}</span>
                                      </div>
                                    );
                                  }
                                  return null;
                                })()}

                                {/* Row 2: Value + Owner */}
                                <div className="flex items-center justify-between mt-3">
                                  <p className={cn(
                                    "text-base font-extrabold",
                                    lead.value ? "text-gray-900 dark:text-gray-100" : "text-gray-300 dark:text-gray-600"
                                  )}>
                                    {lead.value ? formatValue(lead.value) : '$0'}
                                  </p>
                                  {ownerInfo && (
                                    <div className="flex items-center gap-1.5 flex-shrink-0" title={ownerName || ''}>
                                      {ownerAvatar ? (
                                        <img src={ownerAvatar} alt="" className="w-7 h-7 rounded-full object-cover border-2 border-white dark:border-gray-800 shadow-sm" />
                                      ) : ownerInitials ? (
                                        <div className="w-7 h-7 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center text-[10px] font-bold text-gray-500 dark:text-gray-400 border-2 border-white dark:border-gray-800 shadow-sm">
                                          {ownerInitials}
                                        </div>
                                      ) : null}
                                      {ownerName && <span className="text-[10px] font-semibold text-gray-500 dark:text-gray-400 max-w-[80px] truncate">{ownerName}</span>}
                                    </div>
                                  )}
                                </div>

                                {/* Expected close date */}
                                {lead.expectedCloseDate && (
                                  <div className="flex items-center gap-1.5 mt-1.5 text-[10px] text-amber-600 dark:text-amber-400 font-semibold">
                                    <Calendar size={11} className="flex-shrink-0" />
                                    <span>Close: {dayjs(lead.expectedCloseDate).format('MMM D, YYYY')}</span>
                                  </div>
                                )}

                                {/* Time ago */}
                                <p className="text-[10px] text-gray-400 dark:text-gray-500 font-medium mt-1.5">
                                  {formatTimeAgo(lead.createdAt)}
                                </p>

                                {/* Bottom: Phone + Email action icons */}
                                <div className="flex items-center justify-end gap-2 mt-2.5 pt-2 border-t border-gray-100 dark:border-gray-800">
                                  {lead.phone && (
                                    <AntTooltip title={`Call ${lead.phone}`} placement="bottom">
                                      <a href={`tel:${lead.phone}`} onClick={e => e.stopPropagation()} className="flex items-center gap-1 text-gray-400 dark:text-gray-500 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors cursor-pointer">
                                        <PhoneCall size={13} />
                                      </a>
                                    </AntTooltip>
                                  )}
                                  {lead.email && (
                                    <AntTooltip title={`Email ${lead.email}`} placement="bottom">
                                      <a href={`mailto:${lead.email}`} onClick={e => e.stopPropagation()} className="flex items-center gap-1 text-gray-400 dark:text-gray-500 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors cursor-pointer">
                                        <Mail size={13} />
                                      </a>
                                    </AntTooltip>
                                  )}
                                  {lead.website && (
                                    <AntTooltip title={lead.website} placement="bottom">
                                      <a href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} className="flex items-center gap-1 text-gray-400 dark:text-gray-500 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors cursor-pointer">
                                        <Globe size={13} />
                                      </a>
                                    </AntTooltip>
                                  )}
                                </div>
                              </div>
                            </div>
                          )}
                        </Draggable>
                      );})
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center text-gray-300 dark:text-gray-600 border-2 border-dashed border-gray-200/60 dark:border-gray-700/40 rounded-xl mt-1 py-12">
                        <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center mb-3", color.light)}>
                          <Inbox size={18} className={color.text} />
                        </div>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-600">
                          {hasActiveFilters ? 'No matching leads' : 'No leads yet'}
                        </p>
                      </div>
                    )}
                    {provided.placeholder}
                  </div>

                  {/* Stage Footer: Total Value + Probability */}
                  {leadsCount > 0 && (() => {
                    const totalValue = (filteredLeads || []).reduce((sum, l) => sum + (l.value || 0), 0);
                    const probability = Math.min(Math.round(((stageIndex + 1) / (selectedPipeline?.stages?.length || 1)) * 100), 100);
                    return (
                      <div className="mt-3 pt-3 border-t border-gray-200/60 dark:border-gray-700/40 flex items-center justify-between px-1">
                        <div>
                          <p className="text-sm font-extrabold text-gray-900 dark:text-gray-100">{formatValue(totalValue)}</p>
                          <p className="text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Total value</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <TrendingUp size={12} className="text-emerald-500" />
                          <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">{probability}%</span>
                          <span className="text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Probability</span>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </Droppable>
          );})}
        </div>
      </DragDropContext>
      ) : (
        /* Won / Lost Leads List */
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <div className={cn(
              "w-9 h-9 rounded-xl flex items-center justify-center shadow-md",
              statusFilter === 'won'
                ? "bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-emerald-200/50 dark:shadow-emerald-900/30"
                : "bg-gradient-to-br from-red-400 to-red-600 shadow-red-200/50 dark:shadow-red-900/30"
            )}>
              {statusFilter === 'won' ? <CheckCircle size={18} className="text-white" /> : <XCircle size={18} className="text-white" />}
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-gray-900 dark:text-gray-100">
                {statusFilter === 'won' ? 'Won Leads' : 'Lost Leads'}
              </h2>
              <p className="text-xs text-gray-400 dark:text-gray-500">{filteredStatusLeads.length} {filteredStatusLeads.length === 1 ? 'lead' : 'leads'}</p>
            </div>
          </div>

          {isLoadingStatus ? (
            <div className="flex items-center justify-center py-24">
              <Loader2 size={28} className="animate-spin text-indigo-400" />
            </div>
          ) : filteredStatusLeads.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-gray-400 dark:text-gray-500 bg-white/50 dark:bg-gray-900/50 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700">
              <div className={cn(
                "w-16 h-16 rounded-2xl flex items-center justify-center mb-4",
                statusFilter === 'won' ? "bg-emerald-50 dark:bg-emerald-950/40" : "bg-red-50 dark:bg-red-950/40"
              )}>
                {statusFilter === 'won' ? <CheckCircle size={28} className="text-emerald-300 dark:text-emerald-700" /> : <XCircle size={28} className="text-red-300 dark:text-red-700" />}
              </div>
              <p className="text-sm font-bold text-gray-500 dark:text-gray-400">No {statusFilter} leads yet</p>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Leads marked as {statusFilter} will appear here</p>
            </div>
          ) : (
            <div
              ref={statusScrollRef}
              onScroll={handleStatusScroll}
              className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200/80 dark:border-gray-700/80 overflow-auto shadow-sm"
              style={{ maxHeight: 'calc(100vh - 280px)' }}
            >
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-800/50">
                    <th className="text-left px-5 py-3.5 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Lead</th>
                    <th className="text-left px-5 py-3.5 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Value</th>
                    <th className="text-left px-5 py-3.5 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Source</th>
                    <th className="text-left px-5 py-3.5 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Pipeline / Stage</th>
                    <th className="text-left px-5 py-3.5 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Labels</th>
                    <th className="text-left px-5 py-3.5 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">
                      {statusFilter === 'won' ? 'Won Date' : 'Lost Date'}
                    </th>
                    {statusFilter === 'lost' && (
                      <th className="text-left px-5 py-3.5 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Reason</th>
                    )}
                    <th className="text-right px-5 py-3.5 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStatusLeads.map((lead) => (
                    <tr
                      key={lead._id || lead.id}
                      onClick={() => setSelectedLeadForDetail(lead)}
                      className="border-b border-gray-50 dark:border-gray-800/50 hover:bg-indigo-50/30 dark:hover:bg-indigo-950/20 transition-colors cursor-pointer group"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "w-9 h-9 rounded-xl flex items-center justify-center text-white text-xs font-black shadow-sm",
                            statusFilter === 'won' ? "bg-gradient-to-br from-emerald-400 to-emerald-600" : "bg-gradient-to-br from-red-400 to-red-600"
                          )}>
                            {(lead.title || '?')[0].toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-gray-900 dark:text-gray-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate max-w-[180px]">{lead.title}</p>
                            {lead.email && <p className="text-[10px] text-gray-400 dark:text-gray-500 truncate max-w-[180px]">{lead.email}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="text-sm font-extrabold text-gray-900 dark:text-gray-100">{lead.value ? formatValue(lead.value) : '-'}</span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="text-xs font-medium text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded-md">{lead.source || '-'}</span>
                      </td>
                      <td className="px-5 py-3.5">
                        {lead.closedFromPipelineName ? (
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs font-bold text-gray-700 dark:text-gray-300">{lead.closedFromPipelineName}</span>
                            {lead.closedFromStageName && (
                              <span className="text-[10px] font-medium text-gray-400 dark:text-gray-500">{lead.closedFromStageName}</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          {(lead.labels || []).map((label, idx) => (
                            <span key={idx} className="px-1.5 py-0.5 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-md text-[8px] font-black uppercase tracking-wider">
                              {label}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                          {(statusFilter === 'won' ? lead.wonAt : lead.lostAt)
                            ? new Date(statusFilter === 'won' ? lead.wonAt : lead.lostAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                            : '-'}
                        </span>
                      </td>
                      {statusFilter === 'lost' && (
                        <td className="px-5 py-3.5">
                          <span className="text-xs text-gray-500 dark:text-gray-400 max-w-[200px] truncate block">{lead.lostReason || '-'}</span>
                        </td>
                      )}
                      <td className="px-5 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => {
                            setSelectedLeadForPipeline(lead);
                            setIsPipelineModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-indigo-600 dark:text-indigo-400 rounded-lg text-[11px] font-bold hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors whitespace-nowrap"
                          title="Re-add to pipeline first stage"
                        >
                          <ArrowUpRight size={12} />
                          Re-add
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {isFetchingNextStatusPage && (
                <div className="flex items-center justify-center py-4 border-t border-gray-100 dark:border-gray-800">
                  <Loader2 size={18} className="animate-spin text-indigo-400" />
                  <span className="ml-2 text-xs font-medium text-gray-400 dark:text-gray-500">Loading more...</span>
                </div>
              )}
              {!hasNextStatusPage && filteredStatusLeads.length > 0 && (
                <div className="flex items-center justify-center py-3 border-t border-gray-100 dark:border-gray-800">
                  <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">End of list</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Pipeline Selection Modal (for moving between pipelines) */}
      {isPipelineModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
                  <Layout size={20} />
                </div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100">Move to Pipeline</h3>
              </div>
              <button onClick={() => setIsPipelineModalOpen(false)} className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-3">
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">Choose which pipeline to move <span className="font-bold text-gray-900 dark:text-gray-100">{selectedLeadForPipeline?.title}</span> to.</p>
              {pipelines.map(pipeline => (
                <button
                  key={(pipeline._id || pipeline.id)?.toString()}
                  onClick={() => handleAddToPipeline((pipeline._id || pipeline.id)?.toString())}
                  className="w-full flex items-center justify-between p-4 border border-gray-200 dark:border-gray-700 rounded-xl hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-all group"
                >
                  <span className="font-bold text-gray-700 dark:text-gray-300 group-hover:text-indigo-600">{pipeline.name}</span>
                  <ChevronRight size={18} className="text-gray-300 dark:text-gray-600 group-hover:text-indigo-600" />
                </button>
              ))}
            </div>
            <div className="p-6 bg-gray-50 dark:bg-gray-800/50">
              <button
                onClick={() => setIsPipelineModalOpen(false)}
                className="w-full px-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-bold text-gray-600 dark:text-gray-400 hover:bg-white dark:hover:bg-gray-800 transition-all"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <PipelineLeadDetailModal
        lead={selectedLeadForDetail}
        teamId={teamId}
        onClose={() => setSelectedLeadForDetail(null)}
        onUpdate={handleUpdateLead}
        onMarkStatus={handleMarkStatus}
        isMarkingStatus={markLeadStatus.isPending}
      />
    </div>
  );
};

const ACTIVITY_TYPE_LABELS = {
  LEAD_CREATED: 'added a new lead',
  LEAD_UPDATED: 'updated lead',
  LEAD_DELETED: 'deleted lead',
  PIPELINE_MOVE: 'moved a deal',
  EMAIL_SENT: 'sent an email to',
  EMAIL_RECEIVED: 'received an email from',
  CALL_LOGGED: 'logged a call with',
  NOTE_ADDED: 'added a note to',
  STAGE_CHANGED: 'changed stage for',
};

const ACTIVITY_ICON_COLORS = ['bg-indigo-500', 'bg-emerald-500', 'bg-blue-500', 'bg-amber-500', 'bg-rose-500', 'bg-cyan-500'];

function cleanName(first, last) {
  const f = (first || '').trim();
  const l = (last || '').trim();
  const parts = [f, l].filter(p => p && p !== '-');
  return parts.join(' ');
}

function formatTimeAgo(dateStr) {
  if (!dateStr) return '';
  const now = new Date();
  const date = new Date(dateStr);
  const seconds = Math.floor((now - date) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min${minutes > 1 ? 's' : ''} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days > 1 ? 's' : ''} ago`;
}

export const Activities = ({ teamId, projectId }) => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN' || user?.teams?.find(t => t.id === teamId)?.role === 'ADMIN';
  const { data: teamMembers = [] } = useTeamMembers(teamId);

  const [dateRange, setDateRange] = useState(null);
  const [selectedMember, setSelectedMember] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const fromDate = dateRange?.[0]?.format('YYYY-MM-DD') || null;
  const toDate = dateRange?.[1]?.format('YYYY-MM-DD') || null;

  // Reset to page 1 when project changes
  useEffect(() => { setCurrentPage(1); }, [projectId]);

  const { data: activitiesData, isLoading } = usePaginatedActivities(teamId, { page: currentPage, limit: pageSize, from: fromDate, to: toDate, userId: selectedMember, projectId });

  const activities = activitiesData?.activities || [];
  const total = activitiesData?.total || 0;

  return (
    <div className="p-8">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-4xl font-bold text-gray-900 dark:text-gray-100">Activities</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-2 font-medium">Track your meetings, calls, and tasks.</p>
        </div>
        <div className="flex items-center gap-3">
          {isAdmin && (
            <Select
              value={selectedMember}
              onChange={(val) => { setSelectedMember(val); setCurrentPage(1); }}
              allowClear
              placeholder="All Members"
              style={{ minWidth: 180 }}
              className="!rounded-lg"
              options={teamMembers.map(m => ({
                value: m.userId,
                label: cleanName(m.user?.firstName, m.user?.lastName) || m.user?.email || m.userId,
              }))}
            />
          )}
          <DatePicker.RangePicker
            value={dateRange}
            onChange={(dates) => { setDateRange(dates); setCurrentPage(1); }}
            format="DD MMM YYYY"
            allowClear
            placeholder={['From Date', 'To Date']}
            className="!rounded-lg"
            style={{ minWidth: 280 }}
          />
          {(dateRange || selectedMember) && (
            <button
              onClick={() => { setDateRange(null); setSelectedMember(null); setCurrentPage(1); }}
              className="px-3 py-1.5 text-xs font-semibold text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 bg-gray-100 dark:bg-gray-800 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
            >
              Clear All
            </button>
          )}
        </div>
      </div>

      {isLoading && (
        <div className="mt-8 bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-start gap-4 p-5 animate-pulse">
                <div className="w-10 h-10 rounded-xl bg-gray-200 dark:bg-gray-700 flex-shrink-0" />
                <div className="flex-1 min-w-0 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-28 bg-gray-200 dark:bg-gray-700 rounded" />
                    <div className="h-4 w-40 bg-gray-100 dark:bg-gray-800 rounded" />
                    <div className="h-4 w-24 bg-gray-200 dark:bg-gray-700 rounded" />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-3 bg-gray-100 dark:bg-gray-800 rounded-full" />
                    <div className="h-3 w-16 bg-gray-100 dark:bg-gray-800 rounded" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {!isLoading && activities.length === 0 && (
        <div className="mt-8 bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-12 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center text-blue-600 mb-4">
            <Calendar size={32} />
          </div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">No activities scheduled</h3>
          <p className="text-gray-500 dark:text-gray-400 max-w-xs mt-2">You&apos;re all caught up! Any upcoming meetings or tasks will appear here.</p>
        </div>
      )}

      {!isLoading && activities.length > 0 && (
        <div className="mt-8 bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {activities.map((activity, i) => {
              const userName = activity.user
                ? `${activity.user.firstName || ''} ${activity.user.lastName || ''}`.trim()
                : 'Unknown';
              const initials = userName.split(' ').map(n => n[0] || '').join('');
              const action = ACTIVITY_TYPE_LABELS[activity.type] || activity.description;
              const isPipelineMove = activity.type === 'PIPELINE_MOVE';
              const target = isPipelineMove ? '' : (activity.lead?.title || activity.metadata?.leadTitle || '');
              const fromStage = isPipelineMove ? activity.metadata?.fromStageName : null;
              const toStage = isPipelineMove ? activity.metadata?.toStageName : null;
              const leadName = isPipelineMove ? (activity.lead?.title || activity.metadata?.leadTitle || '') : '';
              const pipelineName = isPipelineMove ? activity.metadata?.pipelineName : null;
              const colorClass = ACTIVITY_ICON_COLORS[i % ACTIVITY_ICON_COLORS.length];

              return (
                <div key={activity._id || i} className="flex items-start gap-4 p-5 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                  <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-xs shadow-sm flex-shrink-0", colorClass)}>
                    {initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      <span className="font-bold text-gray-900 dark:text-gray-100">{userName}</span>{' '}
                      {isPipelineMove ? (
                        <>
                          {action}{' '}
                          {leadName && <><span className="font-bold text-gray-900 dark:text-gray-100">{leadName}</span>{' '}</>}
                          {fromStage && <>from <span className="font-bold text-gray-900 dark:text-gray-100">{fromStage}</span>{' '}</>}
                          {toStage && <>to <span className="font-bold text-gray-900 dark:text-gray-100">{toStage}</span></>}
                          {pipelineName && (
                            <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700">
                              {pipelineName}
                            </span>
                          )}
                        </>
                      ) : (
                        <>
                          {action}{' '}
                          {target && <span className="font-bold text-gray-900 dark:text-gray-100">{target}</span>}
                        </>
                      )}
                    </p>
                    <div className="flex items-center gap-2 mt-1.5 text-xs text-gray-400 dark:text-gray-500 font-bold">
                      <Clock size={12} />
                      {formatTimeAgo(activity.createdAt)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {total > pageSize && (
            <div className="p-4 flex items-center justify-between border-t border-gray-100 dark:border-gray-800">
              <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">
                Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, total)} of {total}
              </p>
              <Pagination
                current={currentPage}
                pageSize={pageSize}
                total={total}
                onChange={(page) => setCurrentPage(page)}
                showSizeChanger={false}
                size="small"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const PipelineLeadDetailModal = ({ lead: leadProp, teamId, onClose, onUpdate, onConvertToDeal, onMarkStatus, isMarkingStatus }) => {
  const leadId = leadProp?._id || leadProp?.id;

  // Live lead data — keeps UI in sync after follow-up, sidebar edits, etc.
  const { data: liveLead } = useLead(teamId, leadId);
  const lead = liveLead?._id ? { ...leadProp, ...liveLead } : leadProp;

  const hideTwilio = useHideTwilio();
  const [activeTab, setActiveTab] = useState('Updates');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(lead?.title || '');

  useEffect(() => {
    setTitleDraft(lead?.title || '');
  }, [lead?._id, lead?.title]);

  const commitTitle = () => {
    setIsEditingTitle(false);
    const next = (titleDraft || '').trim();
    if (next && next !== lead?.title) {
      handleChange('title', next);
    } else {
      setTitleDraft(lead?.title || '');
    }
  };
  const [activeSubTab, setActiveSubTab] = useState('Unread');
  const [isKeyContactsExpanded, setIsKeyContactsExpanded] = useState(true);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [showLostReasonModal, setShowLostReasonModal] = useState(false);
  const [lostReason, setLostReason] = useState('');
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);
  const { data: teamSettingsForFollowUp } = useTeamSettings(teamId);

  // ── Team members (for owner display) ─────────────────────────────────────────
  const { data: teamMembers = [] } = useTeamMembers(teamId);
  const ownerMember = teamMembers.find(
    (m) => m.userId?.toString() === lead?.ownerId?.toString()
  );
  const ownerName = ownerMember?.user
    ? cleanName(ownerMember.user.firstName, ownerMember.user.lastName)
    : lead?.ownerId
    ? 'Assigned'
    : 'Unassigned';
  const ownerInitials = ownerMember?.user
    ? `${ownerMember.user.firstName?.[0] || ''}${ownerMember.user.lastName?.[0] || ''}`.toUpperCase()
    : '?';

  // ── Check if lead is already in a pipeline ──────────────────────────────────
  const { data: allPipelines = [] } = usePipelines(teamId);
  const leadPipelineInfo = useMemo(() => {
    if (!leadId) return null;
    for (const pipeline of allPipelines) {
      for (const stage of (pipeline.stages || [])) {
        const found = (stage.leads || []).find(l => (l.leadId || l._id || l.id)?.toString() === leadId?.toString());
        if (found) return { pipelineName: pipeline.name, stageName: stage.name, pipelineId: pipeline._id || pipeline.id, stageId: stage._id || stage.id };
      }
    }
    return null;
  }, [allPipelines, leadId]);

  // ── Key Contacts ─────────────────────────────────────────────────────────────
  const { data: keyContacts = [] } = useKeyContacts(teamId, leadId);
  const addKeyContact = useAddKeyContact(teamId, leadId);
  const updateKeyContact = useUpdateKeyContact(teamId, leadId);
  const removeKeyContact = useRemoveKeyContact(teamId, leadId);

  const [showAddContactModal, setShowAddContactModal] = useState(false);
  const [newContact, setNewContact] = useState({ name: '', email: '', phone: '' });
  const [addContactError, setAddContactError] = useState('');

  const [showEditContactModal, setShowEditContactModal] = useState(false);
  const [editContact, setEditContact] = useState(null); // { _id, name, phone }
  const [editContactError, setEditContactError] = useState('');

  const handleEditContact = (contact) => {
    setEditContact({ _id: contact._id, name: contact.name || '', phone: contact.phone || '' });
    setEditContactError('');
    setShowEditContactModal(true);
  };

  const handleSaveEditContact = async () => {
    if (!editContact) return;
    setEditContactError('');
    try {
      await updateKeyContact.mutateAsync({ contactId: editContact._id, name: editContact.name, phone: editContact.phone });
      setShowEditContactModal(false);
      setEditContact(null);
      toast.success('Contact updated');
    } catch (err) {
      setEditContactError(err.message || 'Failed to update contact');
    }
  };

  const handleAddContact = async () => {
    if (!newContact.email.trim()) return;
    setAddContactError('');
    try {
      await addKeyContact.mutateAsync(newContact);
      setShowAddContactModal(false);
      setNewContact({ name: '', email: '', phone: '' });
      toast.success('Contact added');
    } catch (err) {
      setAddContactError(err.message || 'Failed to add contact');
    }
  };

  // ── Email account (connect/disconnect) ──────────────────────────────────────
  const { data: emailAccount } = useLeadEmailAccount(teamId);
  const connectEmailAccount = useConnectLeadEmailAccount(teamId);
  const disconnectEmailAccount = useDisconnectLeadEmailAccount(teamId);

  // ── Emails (live Gmail, filtered by lead's email) ────────────────────────────
  const subTabToApiTab = { Unread: 'unread', Read: 'read', Sent: 'sent' };
  const emailConnected = !!emailAccount?.connected;
  const {
    data: emailPages,
    isLoading: isLoadingEmails,
    isFetching: isFetchingEmails,
    isError: isEmailError,
    error: emailError,
    refetch: refetchEmails,
    fetchNextPage: fetchNextEmailPage,
    hasNextPage: hasNextEmailPage,
    isFetchingNextPage: isFetchingNextEmailPage,
  } = useLeadEmails(teamId, leadId, subTabToApiTab[activeSubTab] || 'unread', emailConnected);

  const emails = emailPages?.pages?.flatMap((p) => p.emails) ?? [];

  // Scroll sentinel for infinite loading
  const emailScrollSentinelRef = useRef(null);
  const emailObserverRef = useRef(null);
  useEffect(() => {
    if (emailObserverRef.current) emailObserverRef.current.disconnect();
    emailObserverRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextEmailPage && !isFetchingNextEmailPage) {
          fetchNextEmailPage();
        }
      },
      { threshold: 0.1 }
    );
    if (emailScrollSentinelRef.current) emailObserverRef.current.observe(emailScrollSentinelRef.current);
    return () => emailObserverRef.current?.disconnect();
  }, [hasNextEmailPage, isFetchingNextEmailPage, fetchNextEmailPage]);

  // All email addresses for this lead (lead + key contacts)
  const allLeadEmails = [
    ...(lead?.email ? [lead.email] : []),
    ...keyContacts.map((c) => c.email).filter(Boolean),
  ];
  const uniqueLeadEmails = [...new Set(allLeadEmails)];

  // ── Email detail panel ───────────────────────────────────────────────────────
  const [selectedEmailId, setSelectedEmailId] = useState(null);
  const { data: emailDetail, isLoading: isLoadingDetail } = useLeadEmailDetail(teamId, leadId, selectedEmailId);
  const [showReplyBox, setShowReplyBox] = useState(false);
  const [replyBody, setReplyBody] = useState('');

  const [showComposeModal, setShowComposeModal] = useState(false);
  const [composeForm, setComposeForm] = useState({ to: '', subject: '', body: '' });
  const composeEmail = useComposeLeadEmail(teamId, leadId);

  const handleOpenCompose = () => {
    setComposeForm({ to: uniqueLeadEmails[0] || '', subject: '', body: '' });
    setShowComposeModal(true);
  };

  const handleSendEmail = async () => {
    if (!composeForm.subject.trim() || !composeForm.body.trim() || !composeForm.to) return;
    try {
      await composeEmail.mutateAsync(composeForm);
      setShowComposeModal(false);
      setComposeForm({ to: '', subject: '', body: '' });
      toast.success('Email sent');
      setActiveSubTab('Sent');
    } catch {
      // error handled by mutation
    }
  };

  const handleSendReply = async () => {
    if (!replyBody.trim() || !emailDetail) return;
    try {
      await composeEmail.mutateAsync({
        to: emailDetail.senderEmail,
        subject: emailDetail.subject.startsWith('Re:') ? emailDetail.subject : `Re: ${emailDetail.subject}`,
        body: replyBody,
      });
      setReplyBody('');
      setShowReplyBox(false);
      setActiveSubTab('Sent');
      toast.success('Reply sent');
    } catch {
      toast.error('Failed to send reply');
    }
  };

  // ── Documents ────────────────────────────────────────────────────────────────
  const { data: documents = [], isLoading: isLoadingDocs } = useLeadDocuments(teamId, leadId);
  const uploadDoc = useUploadLeadDocument(teamId, leadId);
  const deleteDoc = useDeleteLeadDocument(teamId, leadId);

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [docMenuId, setDocMenuId] = useState(null);
  const fileInputRef = React.useRef(null);

  const formatFileSize = (bytes) => {
    if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
    if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${bytes} B`;
  };

  const getFileType = (name) => name.split('.').pop()?.toUpperCase() || 'FILE';

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) setSelectedFile(file);
  };

  const handleConfirmUpload = async () => {
    if (!selectedFile) return;
    setShowUploadModal(false);
    try {
      await uploadDoc.mutateAsync(selectedFile);
      toast.success('Document uploaded');
    } catch {
      toast.error('Failed to upload document');
    }
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDeleteDoc = (docId) => {
    deleteDoc.mutate(docId, { onSuccess: () => toast.success('Document deleted'), onError: (err) => toast.error(err.message || 'Failed to delete document') });
    setDocMenuId(null);
  };

  const handleDownloadDoc = async (doc) => {
    setDocMenuId(null);
    try {
      const { getAccessToken } = await import('@/lib/api');
      const token = getAccessToken();
      const url = getDocumentDownloadUrl(teamId, leadId, doc._id);
      const res = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = doc.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
    } catch (err) {
      console.error('Download error:', err);
    }
  };

  // ── Milestones ───────────────────────────────────────────────────────────────
  const { data: milestones = [], isLoading: isLoadingMilestones } = useLeadMilestones(teamId, leadId);
  const createMilestone = useCreateLeadMilestone(teamId, leadId);
  const updateMilestone = useUpdateLeadMilestone(teamId, leadId);
  const deleteMilestone = useDeleteLeadMilestone(teamId, leadId);

  const [showMilestoneModal, setShowMilestoneModal] = useState(false);
  const [newMilestone, setNewMilestone] = useState({ title: '', date: '', status: 'Pending' });
  const [editMilestone, setEditMilestone] = useState(null); // { _id, title, date }
  const [showEditMilestoneModal, setShowEditMilestoneModal] = useState(false);

  const handleAddMilestone = () => {
    setNewMilestone({ title: '', date: '', status: 'Pending' });
    setShowMilestoneModal(true);
  };

  const handleOpenEditMilestone = (m) => {
    setEditMilestone({
      _id: m._id,
      title: m.title,
      date: m.dueDate ? m.dueDate.slice(0, 10) : '',
    });
    setShowEditMilestoneModal(true);
  };

  const handleSaveEditMilestone = async () => {
    if (!editMilestone || !editMilestone.title.trim()) return;
    try {
      await updateMilestone.mutateAsync({
        milestoneId: editMilestone._id,
        title: editMilestone.title.trim(),

        dueDate: editMilestone.date || null,
      });
      setShowEditMilestoneModal(false);
      setEditMilestone(null);
      toast.success('Milestone updated');
    } catch {
      toast.error('Failed to update milestone');
    }
  };

  const handleSaveMilestone = async () => {
    if (!newMilestone.title.trim()) return;
    try {
      await createMilestone.mutateAsync({
        title: newMilestone.title.trim(),
        dueDate: newMilestone.date || null,
        status: newMilestone.status,
      });
      setShowMilestoneModal(false);
      setNewMilestone({ title: '', date: '', status: 'Pending' });
      toast.success('Milestone created');
    } catch {
      toast.error('Failed to create milestone');
    }
  };

  const formatMilestoneDate = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  // Updates tab — static placeholder (wired to activity feed in a future pass)
  const updates = [];

  // ── Timeline ─────────────────────────────────────────────────────────────────
  const { data: timelineEntries = [], isLoading: isLoadingTimeline } = useLeadTimeline(teamId, leadId);
  const createTimelineEntry = useCreateLeadTimelineEntry(teamId, leadId);
  const updateTimelineEntry = useUpdateLeadTimelineEntry(teamId, leadId);
  const deleteTimelineEntry = useDeleteLeadTimelineEntry(teamId, leadId);

  const [updatesSubTab, setUpdatesSubTab] = useState('Timeline');
  const [showTimelineModal, setShowTimelineModal] = useState(false);
  const [newTimelineEntry, setNewTimelineEntry] = useState({
    title: '',
    description: '',
    eventDate: dayjs().format('YYYY-MM-DD'),
    type: 'Note',
  });
  const [editTimelineEntry, setEditTimelineEntry] = useState(null);
  const [showEditTimelineModal, setShowEditTimelineModal] = useState(false);
  const [expandedTimelineCallId, setExpandedTimelineCallId] = useState(null);
  const [inlineComment, setInlineComment] = useState('');

  const handlePostInlineComment = async () => {
    if (!inlineComment.trim()) return;
    try {
      await createTimelineEntry.mutateAsync({
        title: inlineComment.trim(),
        description: '',
        eventDate: dayjs().format('YYYY-MM-DD'),
        type: 'Note',
      });
      setInlineComment('');
      toast.success('Comment posted');
    } catch {
      toast.error('Failed to post comment');
    }
  };

  const handleAddTimelineEntry = () => {
    setNewTimelineEntry({
      title: '',
      description: '',
      eventDate: dayjs().format('YYYY-MM-DD'),
      type: 'Note',
    });
    setShowTimelineModal(true);
  };

  const handleSaveTimelineEntry = async () => {
    if (!newTimelineEntry.title.trim() || !newTimelineEntry.eventDate) return;
    try {
      await createTimelineEntry.mutateAsync({
        title: newTimelineEntry.title.trim(),
        description: newTimelineEntry.description.trim(),
        eventDate: newTimelineEntry.eventDate,
        type: newTimelineEntry.type,
      });
      setShowTimelineModal(false);
      setNewTimelineEntry({
        title: '',
        description: '',
        eventDate: dayjs().format('YYYY-MM-DD'),
        type: 'Note',
      });
      toast.success('Timeline entry added');
    } catch {
      toast.error('Failed to add timeline entry');
    }
  };

  // inlineEditField: { entryId, field: 'title' | 'description', value }
  const [inlineEditField, setInlineEditField] = useState(null);

  const handleOpenEditTimeline = (entry) => {
    setEditTimelineEntry({
      _id: entry._id,
      title: entry.title || '',
      description: entry.description || '',
      eventDate: entry.eventDate ? entry.eventDate.slice(0, 10) : '',
      type: entry.type || 'Note',
    });
    setShowEditTimelineModal(true);
  };

  const handleStartInlineEdit = (entry, field) => {
    setInlineEditField({
      entryId: entry._id,
      field,
      value: field === 'title' ? (entry.title || '') : (entry.description || ''),
    });
  };

  const handleSaveInlineField = async (entry) => {
    if (!inlineEditField) return;
    const trimmed = inlineEditField.value.trim();
    if (inlineEditField.field === 'title' && !trimmed) return;
    // skip if unchanged
    if (trimmed === (entry[inlineEditField.field] || '')) {
      setInlineEditField(null);
      return;
    }
    try {
      await updateTimelineEntry.mutateAsync({
        entryId: entry._id,
        [inlineEditField.field]: trimmed,
      });
      setInlineEditField(null);
      toast.success('Updated');
    } catch {
      toast.error('Failed to update');
    }
  };

  const handleSaveEditTimeline = async () => {
    if (!editTimelineEntry || !editTimelineEntry.title.trim() || !editTimelineEntry.eventDate) return;
    try {
      await updateTimelineEntry.mutateAsync({
        entryId: editTimelineEntry._id,
        title: editTimelineEntry.title.trim(),
        description: editTimelineEntry.description.trim(),
        eventDate: editTimelineEntry.eventDate,
        type: editTimelineEntry.type,
      });
      setShowEditTimelineModal(false);
      setEditTimelineEntry(null);
      toast.success('Timeline entry updated');
    } catch {
      toast.error('Failed to update timeline entry');
    }
  };


  const formatTimelineDate = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }) + ' • ' + d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const timelineTypeIcon = (type) => {
    switch (type) {
      case 'Call': return PhoneCall;
      case 'Meeting': return Users;
      case 'Email': return Mail;
      case 'Task': return CheckCircle;
      case 'Other': return Clock;
      case 'Note':
      default: return FileText;
    }
  };

  const timelineTypeColors = (type) => {
    switch (type) {
      case 'Call': return 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400';
      case 'Meeting': return 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400';
      case 'Email': return 'bg-sky-50 text-sky-600 dark:bg-sky-900/30 dark:text-sky-400';
      case 'Task': return 'bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400';
      case 'Other': return 'bg-gray-50 text-gray-500 dark:bg-gray-800 dark:text-gray-400';
      case 'Note':
      default: return 'bg-violet-50 text-violet-600 dark:bg-violet-900/30 dark:text-violet-400';
    }
  };

  // ── Sidebar draft state ───────────────────────────────────────────────────────
  const [sidebarDraft, setSidebarDraft] = useState(null);
  const [isSavingSidebar, setIsSavingSidebar] = useState(false);
  const [sidebarSaved, setSidebarSaved] = useState(false);
  const [sidebarErrors, setSidebarErrors] = useState({});

  const validateSidebarFields = (draft) => {
    const errors = {};
    if (draft?.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email)) {
      errors.email = 'Invalid email address';
    }
    if (draft?.phone && !/^[+\d][\d\s\-().]{6,}$/.test(draft.phone)) {
      errors.phone = 'Invalid phone number';
    }
    if (draft?.website && !/^(https?:\/\/)?[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(draft.website)) {
      errors.website = 'Invalid website URL';
    }
    if (draft?.value && isNaN(Number(draft.value))) {
      errors.value = 'Value must be a number';
    }
    return errors;
  };

  useEffect(() => {
    setSidebarDraft({
      labels: lead?.labels || [],
      value: lead?.value || '',
      expectedCloseDate: lead?.expectedCloseDate || '',
      ownerId: lead?.ownerId || null,
      sourceChannel: lead?.sourceChannel || '',
      sourceChannelId: lead?.sourceChannelId || '',
      email: lead?.email || '',
      phone: lead?.phone || '',
      website: lead?.website || '',
      nextActivity: lead?.nextActivity || '',
      comments: lead?.comments || '',
    });
  }, [lead?._id]);

  const handleSidebarSave = () => {
    if (!sidebarDraft) return;
    const errors = validateSidebarFields(sidebarDraft);
    setSidebarErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setIsSavingSidebar(true);
    const payload = { _id: lead._id };
    const SIDEBAR_FIELDS = ['labels','value','expectedCloseDate','ownerId','sourceChannel','sourceChannelId','email','phone','website','nextActivity','comments'];
    for (const key of SIDEBAR_FIELDS) {
      if (sidebarDraft[key] !== undefined) {
        payload[key] = sidebarDraft[key];
      }
    }
    onUpdate(payload);
    setSidebarSaved(true);
    setIsSavingSidebar(false);
    setTimeout(() => {
      setSidebarSaved(false);
    }, 1500);
  };

  // ── Contract Details draft state ──────────────────────────────────────────────
  const [contractDraft, setContractDraft] = useState(null);
  const [isSavingContract, setIsSavingContract] = useState(false);
  const [contractSaved, setContractSaved] = useState(false);

  // Sync draft when lead data changes (e.g. initial load or external update)
  useEffect(() => {
    setContractDraft({
      title: lead?.title || '',
      ownerId: lead?.ownerId || null,
      email: lead?.email || '',
      phone: lead?.phone || '',
      value: lead?.value || '',
      expectedCloseDate: lead?.expectedCloseDate || '',
      sourceChannel: lead?.sourceChannel || '',
      sourceChannelId: lead?.sourceChannelId || '',
    });
  }, [lead?._id]);

  const handleContractDraftChange = (field, value) => {
    setContractDraft(prev => ({ ...prev, [field]: value }));
    setContractSaved(false);
  };

  const handleSaveContractDetails = () => {
    if (!contractDraft) return;
    setIsSavingContract(true);
    onUpdate({ _id: lead._id, ...contractDraft });
    // optimistic — show saved state immediately (onUpdate fires mutation async)
    setContractSaved(true);
    setIsSavingContract(false);
    setTimeout(() => setContractSaved(false), 3000);
  };

  if (!lead) return null;

  const handleChange = (field, value) => {
    onUpdate({ _id: lead._id, [field]: value });
  };

  const tabs = (hideTwilio
    ? ['Updates', 'Communications', 'Contract Details', 'Documents', 'Milestones']
    : ['Updates', 'Calls', 'Communications', 'Contract Details', 'Documents', 'Milestones']);
  const stages = ['Lead', 'Qualified', 'Proposal', 'Negotiation', 'Closed'];
  const currentStageIdx = 1; // Mock current stage

  return createPortal(
    <AnimatePresence>
      {lead && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/20 backdrop-blur-[1px] z-[90]"
          />

          {/* Drawer-style Modal */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed top-0 right-0 h-full w-full max-w-6xl bg-white dark:bg-gray-900 shadow-2xl z-[100] flex flex-col overflow-hidden border-l border-gray-100 dark:border-gray-800 rounded-l-2xl"
          >
            {/* Main Content Area */}
            <div className="flex-1 flex overflow-hidden">
              {/* Left Sidebar */}
              <motion.div
                animate={{ width: isSidebarCollapsed ? 0 : 320, opacity: isSidebarCollapsed ? 0 : 1 }}
                transition={{ duration: 0.2 }}
                className="border-r border-gray-100 dark:border-gray-800 flex flex-col bg-gray-50/30 dark:bg-gray-800/30 overflow-hidden shrink-0"
              >
                {/* Title Section in Sidebar */}
                <div className="p-6 flex items-center justify-between border-b border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900">
                  {isEditingTitle ? (
                    <input
                      autoFocus
                      className="text-lg font-bold text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 border border-indigo-200 dark:border-indigo-700 rounded px-2 py-1 w-full focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      value={titleDraft}
                      onChange={(e) => setTitleDraft(e.target.value)}
                      onBlur={commitTitle}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitTitle();
                        if (e.key === 'Escape') {
                          setTitleDraft(lead.title || '');
                          setIsEditingTitle(false);
                        }
                      }}
                    />
                  ) : (
                    <h2
                      className="text-lg font-bold text-gray-900 dark:text-gray-100 truncate cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 rounded px-2 py-1 -ml-2 transition-colors"
                      onClick={() => setIsEditingTitle(true)}
                    >
                      {lead.title}
                    </h2>
                  )}
                  <button
                    onClick={() => setIsSidebarCollapsed(c => !c)}
                    className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 dark:text-gray-500 hover:text-indigo-600 transition-colors shrink-0 ml-2"
                    title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  >
                    <LayoutList size={18} />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto pl-8 pr-6 pt-2 pb-8 space-y-8">
                  {/* DETAILS Section */}
                  <div>
                    <h3 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] mb-2">Details</h3>
                    <div className="space-y-2">

                      {/* Labels */}
                      <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg px-3 pt-4 pb-1.5 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500 transition-all group/field cursor-text"
                        onClick={(e) => { const inp = e.currentTarget.querySelector('input'); if (inp) inp.focus(); }}
                      >
                        <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 ${(sidebarDraft?.labels || []).length > 0 ? 'top-0 -translate-y-1/2 text-[9px]' : 'top-1/2 -translate-y-1/2 text-[11px] group-focus-within/field:top-0 group-focus-within/field:-translate-y-1/2 group-focus-within/field:text-[9px]'} font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500`}>
                          <Tag size={10} />
                          Labels
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(sidebarDraft?.labels || []).map((label, idx) => (
                            <span key={idx} className="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 text-[11px] font-semibold rounded-full border border-indigo-200 dark:border-indigo-800 transition-all hover:bg-indigo-100 dark:hover:bg-indigo-900/40">
                              {label}
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); setSidebarDraft(p => ({ ...p, labels: (p.labels || []).filter((_, i) => i !== idx) })); }}
                                className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-indigo-200 dark:hover:bg-indigo-800 text-indigo-400 hover:text-red-500 transition-colors text-xs"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                          <input
                            className="flex-1 min-w-[80px] text-xs bg-transparent border-none focus:outline-none font-medium text-gray-900 dark:text-gray-100 py-0.5"
                            placeholder=""
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                const val = e.target.value.trim();
                                if (val) {
                                  setSidebarDraft(p => ({ ...p, labels: [...(p.labels || []), val] }));
                                  e.target.value = '';
                                }
                              }
                              if (e.key === 'Backspace' && !e.target.value && (sidebarDraft?.labels || []).length > 0) {
                                setSidebarDraft(p => ({ ...p, labels: (p.labels || []).slice(0, -1) }));
                              }
                            }}
                          />
                        </div>
                      </div>

                      {/* Value */}
                      <div className={`relative border rounded-lg px-3 py-2 transition-colors group/field ${sidebarErrors.value ? 'border-red-400 dark:border-red-500' : 'border-gray-200 dark:border-gray-700 focus-within:border-indigo-500'}`}>
                        <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 ${sidebarDraft?.value ? 'top-0 -translate-y-1/2 text-[9px]' : 'top-1/2 -translate-y-1/2 text-[11px] group-focus-within/field:top-0 group-focus-within/field:-translate-y-1/2 group-focus-within/field:text-[9px]'} font-bold uppercase tracking-widest ${sidebarErrors.value ? 'text-red-500' : 'text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500'}`}>
                          <DollarSign size={10} />
                          Value
                        </span>
                        <input
                          className="w-full text-xs bg-transparent border-none focus:outline-none font-medium text-gray-900 dark:text-gray-100"
                          value={sidebarDraft?.value || ''}
                          onChange={(e) => { setSidebarDraft(p => ({ ...p, value: e.target.value })); setSidebarErrors(p => ({ ...p, value: undefined })); }}
                          placeholder=""
                        />
                        {sidebarErrors.value && <p className="text-[10px] text-red-500 mt-0.5">{sidebarErrors.value}</p>}
                      </div>

                      {/* Expected Close Date */}
                      <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 focus-within:border-indigo-500 transition-colors group/field">
                        <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 ${sidebarDraft?.expectedCloseDate ? 'top-0 -translate-y-1/2 text-[9px]' : 'top-1/2 -translate-y-1/2 text-[11px] group-focus-within/field:top-0 group-focus-within/field:-translate-y-1/2 group-focus-within/field:text-[9px]'} font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500`}>
                          <Calendar size={10} />
                          Close date
                        </span>
                        <DatePicker
                          value={sidebarDraft?.expectedCloseDate ? dayjs(sidebarDraft.expectedCloseDate) : null}
                          onChange={(date) => setSidebarDraft(p => ({ ...p, expectedCloseDate: date ? date.toISOString() : '' }))}
                          format="MMM D, YYYY"
                          placeholder=""
                          variant="borderless"
                          size="small"
                          className="w-full"
                        />
                      </div>

                      {/* Owner */}
                      <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 focus-within:border-indigo-500 transition-colors group/field">
                        <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 top-0 -translate-y-1/2 text-[9px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500 z-10`}>
                          <Users size={10} />
                          Owner
                        </span>
                        <Select
                          showSearch
                          filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
                          value={sidebarDraft?.ownerId?.toString() || null}
                          onChange={(val) => setSidebarDraft(p => ({ ...p, ownerId: val }))}
                          variant="borderless"
                          size="small"
                          className="w-full"
                          placeholder=""
                          options={teamMembers.map((m) => ({
                            value: m.userId?.toString(),
                            label: m.user ? cleanName(m.user.firstName, m.user.lastName) : m.userId?.toString(),
                          }))}
                        />
                      </div>

                      {/* Source Channel */}
                      <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 focus-within:border-indigo-500 transition-colors group/field">
                        <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 ${sidebarDraft?.sourceChannel ? 'top-0 -translate-y-1/2 text-[9px]' : 'top-1/2 -translate-y-1/2 text-[11px] group-focus-within/field:top-0 group-focus-within/field:-translate-y-1/2 group-focus-within/field:text-[9px]'} font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500`}>
                          <MessageSquare size={10} />
                          Source ch.
                        </span>
                        <input
                          className="w-full text-xs bg-transparent border-none focus:outline-none font-medium text-gray-900 dark:text-gray-100"
                          value={sidebarDraft?.sourceChannel || ''}
                          onChange={(e) => setSidebarDraft(p => ({ ...p, sourceChannel: e.target.value }))}
                          placeholder=""
                        />
                      </div>

                      {/* Source Channel ID */}
                      <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 focus-within:border-indigo-500 transition-colors group/field">
                        <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 ${sidebarDraft?.sourceChannelId ? 'top-0 -translate-y-1/2 text-[9px]' : 'top-1/2 -translate-y-1/2 text-[11px] group-focus-within/field:top-0 group-focus-within/field:-translate-y-1/2 group-focus-within/field:text-[9px]'} font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500`}>
                          <Database size={10} />
                          Source ID
                        </span>
                        <input
                          className="w-full text-xs bg-transparent border-none focus:outline-none font-medium text-gray-900 dark:text-gray-100"
                          value={sidebarDraft?.sourceChannelId || ''}
                          onChange={(e) => setSidebarDraft(p => ({ ...p, sourceChannelId: e.target.value }))}
                          placeholder=""
                        />
                      </div>

                      {/* Comments */}
                      <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 focus-within:border-indigo-500 transition-colors group/field">
                        <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 ${sidebarDraft?.comments ? 'top-0 -translate-y-1/2 text-[9px]' : 'top-1/2 -translate-y-1/2 text-[11px] group-focus-within/field:top-0 group-focus-within/field:-translate-y-1/2 group-focus-within/field:text-[9px]'} font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500`}>
                          <MessageSquare size={10} />
                          Comments
                        </span>
                        <textarea
                          rows={2}
                          className="w-full text-xs bg-transparent border-none focus:outline-none font-medium text-gray-900 dark:text-gray-100 resize-none"
                          value={sidebarDraft?.comments || ''}
                          onChange={(e) => setSidebarDraft(p => ({ ...p, comments: e.target.value }))}
                          placeholder=""
                        />
                      </div>
                    </div>
                  </div>

                  {/* CONTACT Section */}
                  <div>
                    <h3 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] mb-2">Contact Info</h3>
                    <div className="space-y-2">
                      <div className={`relative border rounded-lg px-3 py-2 transition-colors group/field ${sidebarErrors.email ? 'border-red-400 dark:border-red-500' : 'border-gray-200 dark:border-gray-700 focus-within:border-indigo-500'}`}>
                        <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 ${sidebarDraft?.email ? 'top-0 -translate-y-1/2 text-[9px]' : 'top-1/2 -translate-y-1/2 text-[11px] group-focus-within/field:top-0 group-focus-within/field:-translate-y-1/2 group-focus-within/field:text-[9px]'} font-bold uppercase tracking-widest ${sidebarErrors.email ? 'text-red-500' : 'text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500'}`}>
                          <Mail size={10} />
                          Email
                        </span>
                        <input
                          className="w-full text-xs bg-transparent border-none focus:outline-none font-medium text-gray-900 dark:text-gray-100"
                          value={sidebarDraft?.email || ''}
                          onChange={(e) => { setSidebarDraft(p => ({ ...p, email: e.target.value })); setSidebarErrors(p => ({ ...p, email: undefined })); }}
                          placeholder=""
                        />
                        {sidebarErrors.email && <p className="text-[10px] text-red-500 mt-0.5">{sidebarErrors.email}</p>}
                      </div>
                      <div className={`relative border rounded-lg px-3 py-2 transition-colors group/field ${sidebarErrors.phone ? 'border-red-400 dark:border-red-500' : 'border-gray-200 dark:border-gray-700 focus-within:border-indigo-500'}`}>
                        <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 ${sidebarDraft?.phone ? 'top-0 -translate-y-1/2 text-[9px]' : 'top-1/2 -translate-y-1/2 text-[11px] group-focus-within/field:top-0 group-focus-within/field:-translate-y-1/2 group-focus-within/field:text-[9px]'} font-bold uppercase tracking-widest ${sidebarErrors.phone ? 'text-red-500' : 'text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500'}`}>
                          <PhoneCall size={10} />
                          Phone
                        </span>
                        <input
                          className="w-full text-xs bg-transparent border-none focus:outline-none font-medium text-gray-900 dark:text-gray-100"
                          value={sidebarDraft?.phone || ''}
                          onChange={(e) => { setSidebarDraft(p => ({ ...p, phone: e.target.value })); setSidebarErrors(p => ({ ...p, phone: undefined })); }}
                          placeholder=""
                        />
                        {sidebarErrors.phone && <p className="text-[10px] text-red-500 mt-0.5">{sidebarErrors.phone}</p>}
                      </div>
                      <div className={`relative border rounded-lg px-3 py-2 transition-colors group/field ${sidebarErrors.website ? 'border-red-400 dark:border-red-500' : 'border-gray-200 dark:border-gray-700 focus-within:border-indigo-500'}`}>
                        <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 ${sidebarDraft?.website ? 'top-0 -translate-y-1/2 text-[9px]' : 'top-1/2 -translate-y-1/2 text-[11px] group-focus-within/field:top-0 group-focus-within/field:-translate-y-1/2 group-focus-within/field:text-[9px]'} font-bold uppercase tracking-widest ${sidebarErrors.website ? 'text-red-500' : 'text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500'}`}>
                          <Globe size={10} />
                          Website
                        </span>
                        <input
                          className="w-full text-xs bg-transparent border-none focus:outline-none font-medium text-gray-900 dark:text-gray-100"
                          value={sidebarDraft?.website || ''}
                          onChange={(e) => { setSidebarDraft(p => ({ ...p, website: e.target.value })); setSidebarErrors(p => ({ ...p, website: undefined })); }}
                          placeholder=""
                        />
                        {sidebarErrors.website && <p className="text-[10px] text-red-500 mt-0.5">{sidebarErrors.website}</p>}
                      </div>
                      <div className="relative border border-gray-200 dark:border-gray-700 rounded-lg px-3 pt-4 pb-2 focus-within:border-indigo-500 transition-colors group/field">
                        <span className={`absolute left-3 flex items-center gap-1 pointer-events-none transition-all duration-200 bg-white dark:bg-gray-900 px-1 -ml-1 ${sidebarDraft?.nextActivity ? 'top-0 -translate-y-1/2 text-[9px]' : 'top-3 text-[11px] group-focus-within/field:top-0 group-focus-within/field:-translate-y-1/2 group-focus-within/field:text-[9px]'} font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 group-focus-within/field:text-indigo-500`}>
                          <Clock size={10} />
                          Next activity
                        </span>
                        <textarea
                          rows={4}
                          className="w-full text-xs bg-transparent border-none focus:outline-none font-medium text-gray-900 dark:text-gray-100 resize-none leading-relaxed"
                          value={sidebarDraft?.nextActivity || ''}
                          onChange={(e) => setSidebarDraft(p => ({ ...p, nextActivity: e.target.value }))}
                          placeholder=""
                        />
                      </div>
                    </div>
                  </div>

                  {/* PERSON Section */}
                  {/* <div>
                    <h3 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] mb-6">Person</h3>
                    <div className="space-y-6">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 text-sm font-bold">
                          {lead.title.charAt(0).toUpperCase()}
                        </div>
                        <span className="text-base font-bold text-gray-900 dark:text-gray-100">{lead.title}</span>
                      </div>
                      <div className="flex items-center gap-3 text-sm text-gray-500 dark:text-gray-400 group">
                        <MessageSquare size={16} className="text-gray-400 dark:text-gray-500 group-hover:text-indigo-600" />
                        <input
                          className="flex-1 text-sm bg-transparent border-b border-transparent hover:border-gray-200 dark:hover:border-gray-700 focus:border-indigo-500 focus:outline-none py-1 font-medium text-gray-900 dark:text-gray-100"
                          value={sidebarDraft?.email || ''}
                          onChange={(e) => setSidebarDraft(p => ({ ...p, email: e.target.value }))}
                          placeholder="Add email"
                        />
                      </div>
                      <div className="flex items-center gap-3 text-sm text-gray-500 dark:text-gray-400 group">
                        <Clock size={16} className="text-gray-400 dark:text-gray-500 group-hover:text-indigo-600" />
                        <input
                          className="flex-1 text-sm bg-transparent border-b border-transparent hover:border-gray-200 dark:hover:border-gray-700 focus:border-indigo-500 focus:outline-none py-1 font-medium text-gray-900 dark:text-gray-100"
                          value={sidebarDraft?.phone || ''}
                          onChange={(e) => setSidebarDraft(p => ({ ...p, phone: e.target.value }))}
                          placeholder="Add phone"
                        />
                      </div>
                    </div>
                  </div> */}

                  {/* ORGANIZATION Section */}
                  {/* <div>
                    <h3 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] mb-4">Organization</h3>
                    <button className="text-indigo-600 text-sm font-bold hover:underline">+ Link an organization</button>
                  </div> */}
                </div>

                {/* Bottom Actions in Sidebar */}
                <div className="p-6 border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900">
                  {(!onConvertToDeal || !leadPipelineInfo) && lead?.status !== 'won' && lead?.status !== 'lost' && (
                    <div className="flex items-center gap-3 mb-4">
                      <button
                        onClick={() => onMarkStatus?.({ leadId: lead._id || lead.id, status: 'won' })}
                        disabled={isMarkingStatus}
                        className="flex-1 bg-[#2e7d32] hover:bg-[#1b5e20] text-white px-4 py-2 rounded-lg text-xs font-bold transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                      >
                        {isMarkingStatus ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle size={12} />}
                        Won
                      </button>
                      <button
                        onClick={() => setShowLostReasonModal(true)}
                        disabled={isMarkingStatus}
                        className="flex-1 bg-[#d32f2f] hover:bg-[#c62828] text-white px-4 py-2 rounded-lg text-xs font-bold transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                      >
                        <XCircle size={12} />
                        Lost
                      </button>
                    </div>
                  )}
                  {(lead?.status === 'won' || lead?.status === 'lost') && (
                    <div className={cn(
                      "flex items-center gap-2 mb-4 px-4 py-2.5 rounded-lg text-xs font-bold",
                      lead.status === 'won' ? "bg-green-50 text-green-700 border border-green-200" : "bg-red-50 text-red-700 border border-red-200"
                    )}>
                      {lead.status === 'won' ? <CheckCircle size={14} /> : <XCircle size={14} />}
                      {lead.status === 'won' ? 'Marked as Won' : 'Marked as Lost'}
                      {lead.lostReason && <span className="text-red-500 font-normal ml-1">— {lead.lostReason}</span>}
                    </div>
                  )}
                  <div className="space-y-2.5">
                    {onConvertToDeal && !leadPipelineInfo && (
                      <button
                        onClick={() => onConvertToDeal(lead)}
                        className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-bold rounded-xl text-sm transition-all shadow-lg shadow-emerald-100 dark:shadow-none"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
                        Add to Pipeline
                      </button>
                    )}
                    {leadPipelineInfo && (
                      <div className="flex items-center gap-2 px-4 py-2.5 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-lg text-xs font-bold text-indigo-700 dark:text-indigo-300">
                        <FolderKanban size={14} />
                        <span>{leadPipelineInfo.pipelineName}</span>
                        <ChevronRight size={12} className="text-indigo-400" />
                        <span>{leadPipelineInfo.stageName}</span>
                      </div>
                    )}
                    <button
                      onClick={handleSidebarSave}
                      disabled={isSavingSidebar}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-bold transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSavingSidebar ? <Loader2 size={14} className="animate-spin" /> : sidebarSaved ? <CheckCircle size={14} /> : null}
                      {sidebarSaved ? 'Saved!' : 'Save Changes'}
                    </button>
                  </div>
                </div>
              </motion.div>

              {/* Right Content Area */}
              <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-gray-900">
                {/* Header Area */}
                <div className="bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800">
                  <div className="pl-4 pr-4 py-2 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {isSidebarCollapsed && (
                        <button
                          onClick={() => setIsSidebarCollapsed(false)}
                          className="p-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-sm hover:border-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-all shrink-0"
                          title="Expand sidebar"
                        >
                          <LayoutList size={18} className="text-gray-600 dark:text-gray-400" />
                        </button>
                      )}
                      <div className="text-left">
                        <p className="text-[13px] font-black text-gray-900 dark:text-gray-100 leading-none">{lead.title}</p>
                        <p className="text-[9px] text-gray-400 dark:text-gray-500 font-bold uppercase">Lead Details</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <FollowUpTriggerButton
                        followUp={lead.followUp}
                        onClick={() => setShowFollowUpModal(true)}
                      />
                      <button onClick={onClose} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg text-gray-500 dark:text-gray-400">
                        <X size={20} />
                      </button>
                    </div>
                  </div>
                </div>

                <FollowUpScheduler
                  open={showFollowUpModal}
                  lead={lead}
                  teamId={teamId}
                  settings={teamSettingsForFollowUp}
                  onClose={() => setShowFollowUpModal(false)}
                />

                <div className="flex-1 overflow-y-auto">
                  {/* Key Contacts & Team Assigned Header */}
                  <div className="pl-8 pr-8 py-4 space-y-4">
                    {/* Add Key Contact Modal */}
                    <AnimatePresence>
                      {showAddContactModal && (
                        <>
                          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => { setShowAddContactModal(false); setAddContactError(''); }} className="fixed inset-0 bg-black/30 backdrop-blur-[2px] z-[200]" />
                          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.15 }} className="fixed inset-0 z-[210] flex items-center justify-center p-4">
                            <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4" onClick={e => e.stopPropagation()}>
                              <div className="flex items-center justify-between">
                                <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">Add Key Contact</h3>
                                <button onClick={() => { setShowAddContactModal(false); setAddContactError(''); }} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 hover:text-gray-600 transition-colors"><X size={16} /></button>
                              </div>
                              <div className="space-y-3">
                                <div>
                                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Name</label>
                                  <input autoFocus value={newContact.name} onChange={e => setNewContact(p => ({ ...p, name: e.target.value }))} className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 dark:bg-gray-800 dark:placeholder-gray-500 transition-all" placeholder="Contact name" />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Email <span className="text-red-400">*</span></label>
                                  <input type="email" value={newContact.email} onChange={e => setNewContact(p => ({ ...p, email: e.target.value }))} onKeyDown={e => e.key === 'Enter' && handleAddContact()} className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 dark:bg-gray-800 dark:placeholder-gray-500 transition-all" placeholder="contact@email.com" />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Phone</label>
                                  <input value={newContact.phone} onChange={e => setNewContact(p => ({ ...p, phone: e.target.value }))} className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 dark:bg-gray-800 dark:placeholder-gray-500 transition-all" placeholder="+1 (555) 000-0000" />
                                </div>
                                {addContactError && <p className="text-xs text-red-500 font-medium">{addContactError}</p>}
                              </div>
                              <div className="flex gap-3 pt-1">
                                <button onClick={() => { setShowAddContactModal(false); setAddContactError(''); }} className="flex-1 px-4 py-2 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-all">Cancel</button>
                                <button onClick={handleAddContact} disabled={addKeyContact.isPending || !newContact.email.trim()} className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                                  {addKeyContact.isPending && <Loader2 size={14} className="animate-spin" />}
                                  Add Contact
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        </>
                      )}
                    </AnimatePresence>

                    {/* Edit Key Contact Modal */}
                    <AnimatePresence>
                      {showEditContactModal && editContact && (
                        <>
                          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => { setShowEditContactModal(false); setEditContactError(''); }} className="fixed inset-0 bg-black/30 backdrop-blur-[2px] z-[200]" />
                          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.15 }} className="fixed inset-0 z-[210] flex items-center justify-center p-4">
                            <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4" onClick={e => e.stopPropagation()}>
                              <div className="flex items-center justify-between">
                                <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">Edit Contact</h3>
                                <button onClick={() => { setShowEditContactModal(false); setEditContactError(''); }} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 hover:text-gray-600 transition-colors"><X size={16} /></button>
                              </div>
                              <div className="space-y-3">
                                <div>
                                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Name</label>
                                  <input autoFocus value={editContact.name} onChange={e => setEditContact(p => ({ ...p, name: e.target.value }))} className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 dark:bg-gray-800 dark:placeholder-gray-500 transition-all" placeholder="Contact name" />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Phone</label>
                                  <input value={editContact.phone} onChange={e => setEditContact(p => ({ ...p, phone: e.target.value }))} onKeyDown={e => e.key === 'Enter' && handleSaveEditContact()} className="w-full px-3 py-2 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 dark:bg-gray-800 dark:placeholder-gray-500 transition-all" placeholder="+1 (555) 000-0000" />
                                </div>
                                {editContactError && <p className="text-xs text-red-500 font-medium">{editContactError}</p>}
                              </div>
                              <div className="flex gap-3 pt-1">
                                <button onClick={() => { setShowEditContactModal(false); setEditContactError(''); }} className="flex-1 px-4 py-2 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-all">Cancel</button>
                                <button onClick={handleSaveEditContact} disabled={updateKeyContact.isPending} className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                                  {updateKeyContact.isPending && <Loader2 size={14} className="animate-spin" />}
                                  Save
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        </>
                      )}
                    </AnimatePresence>

                    <div className="grid grid-cols-2 gap-3">
                      <div
                        onClick={() => setIsKeyContactsExpanded(!isKeyContactsExpanded)}
                        className={cn(
                          "border-2 rounded-xl p-2 flex items-center justify-between cursor-pointer transition-all",
                          isKeyContactsExpanded ? "border-indigo-600 bg-indigo-50/30 dark:bg-indigo-900/10" : "border-gray-200 dark:border-gray-700 bg-gray-50/30 dark:bg-gray-800/30 hover:border-indigo-300 dark:hover:border-indigo-600"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center transition-colors", isKeyContactsExpanded ? "bg-indigo-100 text-indigo-600" : "bg-gray-100 dark:bg-gray-700 text-gray-400 dark:text-gray-500")}>
                            <Users size={16} />
                          </div>
                          <span className={cn("text-[10px] font-black uppercase tracking-widest", isKeyContactsExpanded ? "text-indigo-600" : "text-gray-400 dark:text-gray-500")}>Key Contacts</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={cn("px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors", isKeyContactsExpanded ? "bg-indigo-100 text-indigo-600" : "bg-gray-100 dark:bg-gray-700 text-gray-400 dark:text-gray-500")}>{keyContacts.length}</span>
                          <ChevronDown size={14} className={cn("transition-transform", isKeyContactsExpanded ? "text-indigo-600 rotate-0" : "text-gray-400 dark:text-gray-500 -rotate-90")} />
                        </div>
                      </div>
                    </div>

                    {/* Key Contacts List */}
                    {isKeyContactsExpanded && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">Key Contacts List</h3>
                          <button
                            onClick={() => { setNewContact({ name: '', email: '', phone: '' }); setAddContactError(''); setShowAddContactModal(true); }}
                            className="flex items-center gap-2 px-3 py-1 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 transition-colors"
                          >
                            <Plus size={14} />
                            Add Key Contact
                          </button>
                        </div>
                        {keyContacts.length === 0 ? (
                          <div className="py-4 text-center text-gray-400 dark:text-gray-500 text-xs">
                            No contacts yet. Add one above.
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-3">
                            {keyContacts.map((contact) => {
                              const initials = contact.name
                                ? contact.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
                                : contact.email.slice(0, 2).toUpperCase();
                              return (
                                <div key={contact._id} className="border border-gray-200 dark:border-gray-700 rounded-xl p-3 relative group hover:border-indigo-300 dark:hover:border-indigo-600 transition-all">
                                  <div className="absolute top-3 right-3 flex items-center gap-1">
                                    <button
                                      onClick={() => handleEditContact(contact)}
                                      className="text-gray-300 dark:text-gray-600 hover:text-indigo-500 transition-colors"
                                      title="Edit contact"
                                    >
                                      <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                                    </button>
                                    <button
                                      onClick={() => removeKeyContact.mutate(contact._id, { onSuccess: () => toast.success('Contact removed'), onError: (err) => toast.error(err.message || 'Failed to remove contact') })}
                                      className="text-gray-300 dark:text-gray-600 hover:text-red-500 transition-colors"
                                      title="Remove contact"
                                    >
                                      <X size={14} />
                                    </button>
                                  </div>
                                  <div className="space-y-2">
                                    <div className="flex items-center gap-2">
                                      <h4 className="text-xs font-bold text-gray-900 dark:text-gray-100 truncate pr-4">
                                        {contact.name || contact.email}
                                      </h4>
                                      {contact.name && (
                                        <span className="bg-indigo-50 text-indigo-600 px-1 py-0.5 rounded text-[8px] font-black uppercase shrink-0">{initials}</span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2 text-[10px] text-gray-500 dark:text-gray-400">
                                      <Mail size={12} />
                                      <span className="truncate">{contact.email}</span>
                                    </div>
                                    {contact.phone && (
                                      <div className="flex items-center gap-2 text-[10px] text-gray-500 dark:text-gray-400">
                                        <PhoneCall size={12} />
                                        <span>{contact.phone}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Email Account Connection */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-widest text-[11px]">Email Connection</h3>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setShowFollowUpModal(true)}
                            className={cn(
                              "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition-colors",
                              lead.followUp?.status === 'pending'
                                ? "bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100"
                                : "bg-indigo-50 text-indigo-600 border border-indigo-200 hover:bg-indigo-100"
                            )}
                          >
                            <Bell size={12} />
                            {lead.followUp?.status === 'pending' ? 'Follow Up Set' : 'Followup'}
                          </button>
                          {emailAccount?.connected ? (
                            <>
                              <div className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-lg text-[10px] font-black uppercase border border-emerald-100">
                                <Mail size={12} />
                                <span className="truncate max-w-[120px]">{emailAccount.email}</span>
                              </div>
                              <button
                                onClick={() => disconnectEmailAccount.mutate(undefined, { onSuccess: () => toast.success('Email account disconnected'), onError: (err) => toast.error(err.message || 'Failed to disconnect') })}
                                disabled={disconnectEmailAccount.isPending}
                                className="flex items-center gap-1.5 px-2.5 py-1 bg-rose-500 text-white rounded-lg text-[10px] font-black hover:bg-rose-600 transition-colors uppercase disabled:opacity-50"
                              >
                                <XCircle size={12} />
                                Disconnect
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => connectEmailAccount.mutate(undefined, { onSuccess: () => toast.success('Email account connected'), onError: (err) => toast.error(err.message || 'Failed to connect') })}
                              disabled={connectEmailAccount.isPending}
                              className="flex items-center gap-1.5 px-2.5 py-1 bg-indigo-600 text-white rounded-lg text-[10px] font-black hover:bg-indigo-700 transition-colors uppercase disabled:opacity-50"
                            >
                              <Mail size={12} />
                              {connectEmailAccount.isPending ? 'Connecting...' : 'Connect Gmail'}
                            </button>
                          )}
                        </div>
                      </div>
                      {lead.followUp?.status === 'pending' && lead.followUp?.scheduledAt && (
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-100 dark:border-amber-800">
                          <Clock size={12} className="text-amber-600 shrink-0" />
                          <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400">
                            Follow-up scheduled: {new Date(lead.followUp.scheduledAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })}
                          </span>
                        </div>
                      )}
                      {!emailAccount?.connected && (
                        <p className="text-[10px] text-gray-400 dark:text-gray-500">
                          Connect your Gmail to send and receive emails with this lead.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Tabs */}
                  <div className="sticky top-0 bg-white dark:bg-gray-900 z-10">
                    <div className="flex items-center gap-8 border-b border-gray-100 dark:border-gray-800 pl-8 pr-8 overflow-x-auto">
                      {tabs.map((tab) => (
                        <button
                          key={tab}
                          onClick={() => setActiveTab(tab)}
                          className={cn(
                            "pb-4 pt-4 text-[11px] font-black uppercase tracking-widest transition-all relative whitespace-nowrap flex-shrink-0",
                            activeTab === tab
                              ? "text-indigo-600"
                              : "text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                          )}
                        >
                          <div className="flex items-center gap-2">
                            {tab === 'Communications' && <MessageSquare size={16} />}
                            {tab === 'Updates' && <History size={16} />}
                            {tab === 'Contract Details' && <FileText size={16} />}
                            {tab === 'Documents' && <Paperclip size={16} />}
                            {tab === 'Milestones' && <Target size={16} />}
                            {tab === 'Calls' && <PhoneCall size={16} />}
                            {tab}
                            {tab === 'Calls' && <span className="bg-emerald-600 text-white text-[8px] px-1 rounded font-black">NEW</span>}
                          </div>
                          {activeTab === tab && (
                            <motion.div
                              layoutId="activeTabModal"
                              className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600 rounded-full"
                            />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-8 pr-8">
                    {/* Tab Content */}
                    <div className="flex-1">
                      {activeTab === 'Communications' && (
                        <div className="space-y-8">
                          {/* Compose modal */}
                          <AnimatePresence>
                            {showComposeModal && (
                              <>
                                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowComposeModal(false)} className="fixed inset-0 bg-black/30 backdrop-blur-[2px] z-[200]" />
                                <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.15 }} className="fixed inset-0 z-[210] flex items-center justify-center p-4">
                                  <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-lg p-6 space-y-4" onClick={e => e.stopPropagation()}>
                                    <div className="flex items-center justify-between">
                                      <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">New Email</h3>
                                      <button onClick={() => setShowComposeModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 hover:text-gray-600 transition-colors"><X size={18} /></button>
                                    </div>
                                    <div className="space-y-1">
                                      <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">To</label>
                                      {uniqueLeadEmails.length > 1 ? (
                                        <Select
                                          showSearch
                                          filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
                                          value={composeForm.to}
                                          onChange={(val) => setComposeForm(p => ({ ...p, to: val }))}
                                          className="w-full"
                                          size="large"
                                          options={uniqueLeadEmails.map((e) => ({ value: e, label: e }))}
                                        />
                                      ) : (
                                        <div className="px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-800">
                                          {composeForm.to || 'No email address'}
                                        </div>
                                      )}
                                    </div>
                                    <div className="space-y-1">
                                      <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Subject</label>
                                      <input autoFocus value={composeForm.subject} onChange={e => setComposeForm(p => ({ ...p, subject: e.target.value }))} className="w-full px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 dark:focus:border-indigo-600 transition-all dark:bg-gray-800" placeholder="Email subject" />
                                    </div>
                                    <div className="space-y-1">
                                      <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Message</label>
                                      <textarea value={composeForm.body} onChange={e => setComposeForm(p => ({ ...p, body: e.target.value }))} rows={6} className="w-full px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 dark:focus:border-indigo-600 transition-all dark:bg-gray-800 resize-none" placeholder="Write your message..." />
                                    </div>
                                    <div className="flex gap-3 pt-1">
                                      <button onClick={() => setShowComposeModal(false)} className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-all">Cancel</button>
                                      <button onClick={handleSendEmail} disabled={composeEmail.isPending || !composeForm.subject.trim() || !composeForm.body.trim() || !composeForm.to} className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                                        {composeEmail.isPending && <Loader2 size={14} className="animate-spin" />}
                                        Send
                                      </button>
                                    </div>
                                  </div>
                                </motion.div>
                              </>
                            )}
                          </AnimatePresence>

                          <div className="bg-gray-50 dark:bg-gray-800/50 rounded-2xl p-2 border border-gray-100 dark:border-gray-800 flex items-center gap-2">
                            {/* <button
                              onClick={handleOpenCompose}
                              disabled={!emailAccount?.connected || uniqueLeadEmails.length === 0}
                              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-[10px] font-black uppercase hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100/50 tracking-wider disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <Mail size={14} />
                              Compose Email
                            </button> */}
                            <button
                              onClick={() => refetchEmails()}
                              disabled={isFetchingEmails}
                              className={cn(
                                "flex items-center gap-2 px-4 py-2 text-white rounded-xl text-[10px] font-black uppercase transition-all shadow-lg shadow-indigo-100/50 tracking-wider",
                                isFetchingEmails ? "bg-indigo-400 cursor-not-allowed" : "bg-indigo-600 hover:bg-indigo-700"
                              )}
                            >
                              <History size={14} className={cn(isFetchingEmails && "animate-spin")} />
                              {isFetchingEmails ? "Syncing..." : "Sync"}
                            </button>
                            {!emailAccount?.connected && (
                              <span className="text-[10px] text-gray-400 dark:text-gray-500 font-medium ml-1">Connect Gmail above to enable email</span>
                            )}
                          </div>

                          <div className="space-y-6">
                            <div className="flex items-center gap-8 border-b border-gray-100 dark:border-gray-800">
                              {['Unread', 'Read', 'Sent'].map((sub) => (
                                <button key={sub} onClick={() => { setActiveSubTab(sub); setSelectedEmailId(null); setShowReplyBox(false); }} className={cn(
                                  "pb-4 text-sm font-bold transition-all relative",
                                  sub === activeSubTab ? "text-indigo-600" : "text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                                )}>
                                  {sub}
                                  {sub === activeSubTab && <motion.div layoutId="subTabUnderline" className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600 rounded-full" />}
                                </button>
                              ))}
                            </div>

                            {!emailAccount?.connected ? (
                              <div className="py-20 text-center space-y-3">
                                <div className="w-12 h-12 bg-gray-100 dark:bg-gray-800 rounded-2xl flex items-center justify-center text-gray-400 mx-auto">
                                  <Mail size={22} />
                                </div>
                                <p className="text-gray-500 dark:text-gray-400 font-medium">No Gmail account connected</p>
                                <p className="text-sm text-gray-400 dark:text-gray-500">Connect your Gmail above to see emails for this lead.</p>
                              </div>
                            ) : uniqueLeadEmails.length === 0 ? (
                              <div className="py-20 text-center space-y-3">
                                <div className="w-12 h-12 bg-gray-100 dark:bg-gray-800 rounded-2xl flex items-center justify-center text-gray-400 mx-auto">
                                  <Mail size={22} />
                                </div>
                                <p className="text-gray-500 dark:text-gray-400 font-medium">No email addresses found</p>
                                <p className="text-sm text-gray-400 dark:text-gray-500">Add the lead&apos;s email in the sidebar, or add a key contact with an email above.</p>
                              </div>
                            ) : isEmailError ? (
                              <div className="py-20 text-center space-y-3">
                                <div className="w-12 h-12 bg-red-50 dark:bg-red-900/20 rounded-2xl flex items-center justify-center text-red-400 mx-auto">
                                  <AlertTriangle size={22} />
                                </div>
                                <p className="text-gray-700 dark:text-gray-300 font-medium">Failed to load emails</p>
                                <p className="text-sm text-gray-400 dark:text-gray-500">{emailError?.message || 'An error occurred fetching emails.'}</p>
                                <button
                                  onClick={() => refetchEmails()}
                                  className="mt-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition-colors"
                                >
                                  Try Again
                                </button>
                              </div>
                            ) : isLoadingEmails ? (
                              <div className="py-20 flex flex-col items-center justify-center space-y-4">
                                <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                                <p className="text-gray-500 font-medium">Loading emails...</p>
                              </div>
                            ) : emails.length > 0 ? (
                              <div className="space-y-3">
                                {emails.map((email) => (
                                  <div
                                    key={email.id}
                                    onClick={() => { setSelectedEmailId(email.id); setShowReplyBox(false); setReplyBody(''); }}
                                    className={cn(
                                      "p-4 rounded-2xl border transition-all cursor-pointer group",
                                      selectedEmailId === email.id
                                        ? "border-indigo-400 bg-indigo-50/50 dark:bg-indigo-900/20 dark:border-indigo-600"
                                        : "border-gray-100 dark:border-gray-800 hover:border-indigo-200 dark:hover:border-indigo-700 hover:bg-indigo-50/30 dark:hover:bg-indigo-900/10"
                                    )}
                                  >
                                    <div className="flex items-start justify-between mb-1.5">
                                      <div className="space-y-0.5 min-w-0 flex-1">
                                        <h4 className={cn("text-sm font-bold truncate", selectedEmailId === email.id ? "text-indigo-600" : "text-gray-900 dark:text-gray-100 group-hover:text-indigo-600")}>{email.subject}</h4>
                                        <p className="text-xs text-indigo-500 font-medium truncate">{email.senderEmail}</p>
                                      </div>
                                      <span className="text-[10px] text-gray-400 dark:text-gray-500 font-bold uppercase shrink-0 ml-3">
                                        {email.sentAt ? new Date(email.sentAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : ''}
                                      </span>
                                    </div>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-1 leading-relaxed">{email.preview}</p>
                                  </div>
                                ))}

                                {/* Scroll sentinel for infinite load */}
                                <div ref={emailScrollSentinelRef} className="h-1" />
                                {isFetchingNextEmailPage && (
                                  <div className="flex items-center justify-center py-4">
                                    <Loader2 size={14} className="animate-spin text-indigo-400" />
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="py-20 text-center space-y-2">
                                <p className="text-gray-500 dark:text-gray-400 font-medium">No {activeSubTab.toLowerCase()} emails found.</p>
                                <p className="text-sm text-gray-400 dark:text-gray-500">Searching across: {uniqueLeadEmails.join(', ')}. Click &quot;Sync&quot; to refresh.</p>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                      {activeTab === 'Updates' && (
                        <div className="space-y-6">
                          {/* Sub-tab strip: Timeline | Recent Updates */}
                          <div className="flex items-center gap-1 border-b border-gray-100 dark:border-gray-800">
                            {['Timeline'/*, 'Recent Updates'*/].map((st) => (
                              <button
                                key={st}
                                onClick={() => setUpdatesSubTab(st)}
                                className={cn(
                                  "relative px-4 py-2.5 text-sm font-bold transition-colors",
                                  updatesSubTab === st
                                    ? "text-indigo-600"
                                    : "text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                                )}
                              >
                                {st}
                                {updatesSubTab === st && (
                                  <motion.div
                                    layoutId="activeUpdatesSubTab"
                                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600"
                                  />
                                )}
                              </button>
                            ))}
                          </div>

                          {updatesSubTab === 'Timeline' && (
                            <div className="space-y-6">
                              <div className="flex items-center justify-between">
                                <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Lead Timeline</h3>
                                <button
                                  onClick={handleAddTimelineEntry}
                                  className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                                >
                                  <Plus size={18} />
                                  Add Event
                                </button>
                              </div>

                              {/* Inline comment box */}
                              <div className="border border-gray-200 dark:border-gray-700 rounded-2xl p-4 focus-within:border-indigo-300 dark:focus-within:border-indigo-600 transition-colors">
                                <textarea
                                  value={inlineComment}
                                  onChange={(e) => setInlineComment(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                      e.preventDefault();
                                      handlePostInlineComment();
                                    }
                                  }}
                                  placeholder="Write a comment or update..."
                                  rows={2}
                                  className="w-full bg-transparent text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 resize-none focus:outline-none"
                                />
                                <div className="flex items-center justify-between mt-2">
                                  <p className="text-[11px] text-gray-400 dark:text-gray-500">Press Enter to post, Shift+Enter for new line</p>
                                  <button
                                    onClick={handlePostInlineComment}
                                    disabled={!inlineComment.trim() || createTimelineEntry.isPending}
                                    className="flex items-center gap-2 px-4 py-1.5 bg-indigo-500 text-white rounded-full text-sm font-bold hover:bg-indigo-600 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                                  >
                                    <Send size={14} />
                                    Post
                                  </button>
                                </div>
                              </div>

                              {isLoadingTimeline ? (
                                <div className="py-12 flex items-center justify-center">
                                  <Loader2 size={22} className="animate-spin text-indigo-500" />
                                </div>
                              ) : timelineEntries.length === 0 ? (
                                <div className="py-16 text-center text-gray-400 dark:text-gray-500">
                                  <History size={32} className="mx-auto mb-3 opacity-30" />
                                  <p className="text-sm font-medium">No timeline events yet. Add one to track this lead&apos;s journey.</p>
                                </div>
                              ) : (
                                <div className="relative pl-8 space-y-6 max-h-[60vh] overflow-y-auto pr-2 -mr-2 timeline-scroll">
                                  <div className="absolute left-3 top-2 bottom-2 w-px bg-gray-100 dark:bg-gray-800" />
                                  {timelineEntries.map((entry) => {
                                    const Icon = timelineTypeIcon(entry.type);
                                    const colorClass = timelineTypeColors(entry.type);
                                    const creatorName = entry.createdBy
                                      ? `${entry.createdBy.firstName || ''} ${entry.createdBy.lastName || ''}`.trim() || entry.createdBy.email || 'Unknown'
                                      : 'Unknown';
                                    const isEditingTitle = inlineEditField?.entryId === entry._id && inlineEditField.field === 'title';
                                    const isEditingDesc = inlineEditField?.entryId === entry._id && inlineEditField.field === 'description';
                                    return (
                                      <div key={entry._id} className="relative group">
                                        <div className={cn(
                                          "absolute -left-[26px] top-1 w-6 h-6 rounded-full flex items-center justify-center border-2 border-white dark:border-gray-900 z-10",
                                          colorClass
                                        )}>
                                          <Icon size={12} />
                                        </div>
                                        <div className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl p-4 hover:border-indigo-200 dark:hover:border-indigo-700 transition-all">
                                          <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0 flex-1">
                                              <p className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 mb-1">{lead.title}</p>
                                              {isEditingTitle ? (
                                                <input
                                                  autoFocus
                                                  value={inlineEditField.value}
                                                  onChange={(e) => setInlineEditField(prev => ({ ...prev, value: e.target.value }))}
                                                  onKeyDown={(e) => {
                                                    if (e.key === 'Enter') { e.preventDefault(); handleSaveInlineField(entry); }
                                                    if (e.key === 'Escape') setInlineEditField(null);
                                                  }}
                                                  onBlur={() => handleSaveInlineField(entry)}
                                                  className="block w-full text-sm font-bold text-gray-900 dark:text-gray-100 bg-transparent border-b-2 border-indigo-400 focus:outline-none py-0.5"
                                                />
                                              ) : (
                                                <div className="flex items-center gap-2 flex-wrap">
                                                  <h4
                                                    onClick={() => handleStartInlineEdit(entry, 'title')}
                                                    className="text-sm font-bold text-gray-900 dark:text-gray-100 cursor-text hover:bg-gray-50 dark:hover:bg-gray-800 rounded px-1 -mx-1 transition-colors truncate max-w-[90%]"
                                                    title={entry.title}
                                                  >
                                                    {entry.title}
                                                  </h4>
                                                  <span className={cn("text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full", colorClass)}>
                                                    {entry.type}
                                                  </span>
                                                  {entry.callLogId && (
                                                    <button
                                                      onClick={() => setExpandedTimelineCallId(expandedTimelineCallId === entry._id ? null : entry._id)}
                                                      className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600 hover:text-indigo-700 uppercase tracking-wider"
                                                    >
                                                      {expandedTimelineCallId === entry._id ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                                                      {expandedTimelineCallId === entry._id ? 'Hide details' : 'View details'}
                                                    </button>
                                                  )}
                                                </div>
                                              )}
                                              {isEditingDesc ? (
                                                <div className="mt-2">
                                                  <textarea
                                                    autoFocus
                                                    value={inlineEditField.value}
                                                    onChange={(e) => setInlineEditField(prev => ({ ...prev, value: e.target.value }))}
                                                    onKeyDown={(e) => {
                                                      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSaveInlineField(entry); }
                                                      if (e.key === 'Escape') setInlineEditField(null);
                                                    }}
                                                    onBlur={() => handleSaveInlineField(entry)}
                                                    rows={2}
                                                    className="w-full text-xs text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800/50 border border-indigo-300 dark:border-indigo-600 rounded-lg px-3 py-2 focus:outline-none resize-none"
                                                  />
                                                </div>
                                              ) : entry.description ? (
                                                <div
                                                  onClick={() => handleStartInlineEdit(entry, 'description')}
                                                  className="mt-2 p-2.5 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-100 dark:border-gray-700/50 cursor-text hover:border-gray-200 dark:hover:border-gray-600 transition-colors"
                                                  title="Click to edit"
                                                >
                                                  <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">Notes</p>
                                                  <p className="text-xs text-gray-600 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">{entry.description}</p>
                                                </div>
                                              ) : (
                                                <p
                                                  onClick={() => handleStartInlineEdit(entry, 'description')}
                                                  className="mt-2 text-xs text-gray-300 dark:text-gray-600 cursor-text hover:text-gray-400 dark:hover:text-gray-500 transition-colors italic"
                                                  title="Click to add notes"
                                                >
                                                  + Add notes...
                                                </p>
                                              )}
                                              {entry.callLogId && expandedTimelineCallId === entry._id && (() => {
                                                const cl = entry.callLogId;
                                                const dur = cl.duration || 0;
                                                const durStr = dur ? `${Math.floor(dur / 60)}:${String(Math.floor(dur % 60)).padStart(2, '0')}` : '0:00';
                                                const statusColors = {
                                                  completed: 'bg-emerald-100 text-emerald-700',
                                                  'in-progress': 'bg-blue-100 text-blue-700',
                                                  ringing: 'bg-indigo-100 text-indigo-700',
                                                  failed: 'bg-red-100 text-red-700',
                                                  'no-answer': 'bg-amber-100 text-amber-700',
                                                  busy: 'bg-amber-100 text-amber-700',
                                                };
                                                return (
                                                  <div className="mt-3 p-3 bg-gray-50 dark:bg-gray-800/50 rounded-xl space-y-3">
                                                    <div className="flex flex-wrap items-center gap-3 text-xs">
                                                      <span className={cn("font-bold uppercase tracking-wider px-2 py-0.5 rounded", statusColors[cl.status] || 'bg-gray-100 text-gray-600')}>
                                                        {cl.status}
                                                      </span>
                                                      <span className="inline-flex items-center gap-1 text-gray-500">
                                                        {cl.mode === 'browser' ? <Globe size={11} /> : <Smartphone size={11} />}
                                                        {cl.mode === 'browser' ? 'Browser' : 'Phone'}
                                                      </span>
                                                      <span className="inline-flex items-center gap-1 text-gray-500">
                                                        <Clock size={11} />
                                                        {durStr}
                                                      </span>
                                                      {cl.toNumber && (
                                                        <span className="text-gray-500">To: {cl.toNumber}</span>
                                                      )}
                                                    </div>
                                                    {cl.recordingSid ? (
                                                      <RecordingPlayer teamId={teamId} leadId={leadId} callId={cl._id} />
                                                    ) : cl.status === 'completed' ? (
                                                      <p className="text-xs text-gray-400">Recording processing…</p>
                                                    ) : null}
                                                  </div>
                                                );
                                              })()}
                                              <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-2 font-medium">
                                                {formatTimelineDate(entry.eventDate)} • {creatorName}
                                              </p>
                                            </div>
                                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                                              <button
                                                onClick={() => handleOpenEditTimeline(entry)}
                                                className="p-1.5 rounded-lg text-gray-300 dark:text-gray-600 hover:text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors"
                                                title="Edit entry"
                                              >
                                                <Pencil size={14} />
                                              </button>
                                              <button
                                                onClick={() => deleteTimelineEntry.mutate(entry._id, {
                                                  onSuccess: () => toast.success('Timeline entry deleted'),
                                                  onError: (err) => toast.error(err.message || 'Failed to delete entry'),
                                                })}
                                                className="p-1.5 rounded-lg text-gray-300 dark:text-gray-600 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                                                title="Delete entry"
                                              >
                                                <Trash2 size={14} />
                                              </button>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Recent Updates sub-tab — commented out, kept for future use
                          {updatesSubTab === 'Recent Updates' && (
                            <div className="space-y-8">
                              <div className="flex items-center justify-between">
                                <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Recent Updates</h3>
                                <button className="text-indigo-600 text-sm font-bold hover:underline">View All</button>
                              </div>
                              <div className="relative pl-8 space-y-8">
                                <div className="absolute left-3 top-2 bottom-2 w-px bg-gray-100 dark:bg-gray-800" />
                                {updates.map((update, idx) => (
                                  <div key={update.id} className="relative">
                                    <div className={cn(
                                      "absolute -left-[25px] top-1 w-4 h-4 rounded-full bg-white dark:bg-gray-900 border-2 z-10",
                                      update.completed ? "border-indigo-600" : "border-gray-200 dark:border-gray-700"
                                    )} />
                                    <div>
                                      <h4 className="text-sm font-bold text-gray-900 dark:text-gray-100">{update.title}</h4>
                                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{update.time} • {update.owner}</p>
                                    </div>
                                  </div>
                                ))}
                                {updates.length === 0 && (
                                  <div className="py-8 text-center text-gray-400 dark:text-gray-500 text-sm">
                                    No recent updates.
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                          */}
                        </div>
                      )}

                      {/* Add Timeline Entry Modal */}
                      <AnimatePresence>
                        {showTimelineModal && (
                          <>
                            <motion.div
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              onClick={() => setShowTimelineModal(false)}
                              className="fixed inset-0 bg-black/30 backdrop-blur-[2px] z-[200]"
                            />
                            <motion.div
                              initial={{ opacity: 0, scale: 0.95 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.95 }}
                              transition={{ duration: 0.15 }}
                              className="fixed inset-0 z-[210] flex items-center justify-center p-4"
                            >
                              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-5" onClick={e => e.stopPropagation()}>
                                <div className="flex items-center justify-between">
                                  <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Add Timeline Event</h3>
                                  <button onClick={() => setShowTimelineModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
                                    <X size={18} />
                                  </button>
                                </div>

                                <div className="space-y-4">
                                  <div>
                                    <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Title</label>
                                    <input
                                      autoFocus
                                      type="text"
                                      placeholder="e.g. Follow-up call with client"
                                      value={newTimelineEntry.title}
                                      onChange={e => setNewTimelineEntry(prev => ({ ...prev, title: e.target.value }))}
                                      className="w-full px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 dark:focus:border-indigo-600 transition-all dark:bg-gray-800 dark:placeholder-gray-500"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Description (optional)</label>
                                    <textarea
                                      rows={3}
                                      placeholder="Add details about this event..."
                                      value={newTimelineEntry.description}
                                      onChange={e => setNewTimelineEntry(prev => ({ ...prev, description: e.target.value }))}
                                      className="w-full px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 dark:focus:border-indigo-600 transition-all dark:bg-gray-800 dark:placeholder-gray-500 resize-none"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Event Date</label>
                                    <DatePicker
                                      className="w-full"
                                      value={newTimelineEntry.eventDate ? dayjs(newTimelineEntry.eventDate) : null}
                                      onChange={(date) => setNewTimelineEntry(prev => ({ ...prev, eventDate: date ? date.format('YYYY-MM-DD') : '' }))}
                                      format="MMM D, YYYY"
                                      placeholder="Pick a date"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Type</label>
                                    <Select
                                      value={newTimelineEntry.type}
                                      onChange={(val) => setNewTimelineEntry(prev => ({ ...prev, type: val }))}
                                      className="w-full"
                                      size="large"
                                      options={[
                                        { value: 'Note', label: 'Note' },
                                        { value: 'Call', label: 'Call' },
                                        { value: 'Meeting', label: 'Meeting' },
                                        { value: 'Email', label: 'Email' },
                                        { value: 'Task', label: 'Task' },
                                        { value: 'Other', label: 'Other' },
                                      ]}
                                    />
                                  </div>
                                </div>

                                <div className="flex items-center gap-3 pt-2">
                                  <button
                                    onClick={() => setShowTimelineModal(false)}
                                    className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-all"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    onClick={handleSaveTimelineEntry}
                                    disabled={!newTimelineEntry.title.trim() || !newTimelineEntry.eventDate || createTimelineEntry.isPending}
                                    className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                  >
                                    {createTimelineEntry.isPending && <Loader2 size={14} className="animate-spin" />}
                                    Add Event
                                  </button>
                                </div>
                              </div>
                            </motion.div>
                          </>
                        )}
                      </AnimatePresence>

                      {/* Edit Timeline Entry Modal */}
                      <AnimatePresence>
                        {showEditTimelineModal && editTimelineEntry && (
                          <>
                            <motion.div
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              onClick={() => setShowEditTimelineModal(false)}
                              className="fixed inset-0 bg-black/30 backdrop-blur-[2px] z-[200]"
                            />
                            <motion.div
                              initial={{ opacity: 0, scale: 0.95 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.95 }}
                              transition={{ duration: 0.15 }}
                              className="fixed inset-0 z-[210] flex items-center justify-center p-4"
                            >
                              <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-5" onClick={e => e.stopPropagation()}>
                                <div className="flex items-center justify-between">
                                  <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Edit Timeline Event</h3>
                                  <button onClick={() => setShowEditTimelineModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
                                    <X size={18} />
                                  </button>
                                </div>

                                <div className="space-y-4">
                                  <div>
                                    <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Title</label>
                                    <input
                                      autoFocus
                                      type="text"
                                      value={editTimelineEntry.title}
                                      onChange={e => setEditTimelineEntry(p => ({ ...p, title: e.target.value }))}
                                      className="w-full px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 dark:focus:border-indigo-600 transition-all dark:bg-gray-800"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Description</label>
                                    <textarea
                                      rows={3}
                                      value={editTimelineEntry.description}
                                      onChange={e => setEditTimelineEntry(p => ({ ...p, description: e.target.value }))}
                                      className="w-full px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 dark:focus:border-indigo-600 transition-all dark:bg-gray-800 resize-none"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Event Date</label>
                                    <DatePicker
                                      className="w-full"
                                      value={editTimelineEntry.eventDate ? dayjs(editTimelineEntry.eventDate) : null}
                                      onChange={(date) => setEditTimelineEntry(p => ({ ...p, eventDate: date ? date.format('YYYY-MM-DD') : '' }))}
                                      format="MMM D, YYYY"
                                      placeholder="Pick a date"
                                    />
                                  </div>

                                  <div>
                                    <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Type</label>
                                    <Select
                                      value={editTimelineEntry.type}
                                      onChange={(val) => setEditTimelineEntry(p => ({ ...p, type: val }))}
                                      className="w-full"
                                      size="large"
                                      options={[
                                        { value: 'Note', label: 'Note' },
                                        { value: 'Call', label: 'Call' },
                                        { value: 'Meeting', label: 'Meeting' },
                                        { value: 'Email', label: 'Email' },
                                        { value: 'Task', label: 'Task' },
                                        { value: 'Other', label: 'Other' },
                                      ]}
                                    />
                                  </div>
                                </div>

                                <div className="flex items-center gap-3 pt-2">
                                  <button
                                    onClick={() => setShowEditTimelineModal(false)}
                                    className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-all"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    onClick={handleSaveEditTimeline}
                                    disabled={!editTimelineEntry.title.trim() || !editTimelineEntry.eventDate || updateTimelineEntry.isPending}
                                    className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                  >
                                    {updateTimelineEntry.isPending && <Loader2 size={14} className="animate-spin" />}
                                    Save Changes
                                  </button>
                                </div>
                              </div>
                            </motion.div>
                          </>
                        )}
                      </AnimatePresence>

                      {activeTab === 'Contract Details' && contractDraft && (
                        <div className="max-w-2xl space-y-10">
                          <div className="space-y-6">
                            <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Lead Information</h3>
                            <div className="grid grid-cols-2 gap-8">
                              <div className="space-y-2">
                                <label className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Title</label>
                                <input
                                  className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all dark:bg-gray-800 dark:text-gray-100 dark:border-gray-700"
                                  value={contractDraft.title}
                                  onChange={(e) => handleContractDraftChange('title', e.target.value)}
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Owner</label>
                                <Select
                                  showSearch
                                  filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
                                  value={contractDraft.ownerId?.toString() || null}
                                  onChange={(val) => handleContractDraftChange('ownerId', val)}
                                  className="w-full"
                                  size="large"
                                  placeholder="Assign owner"
                                  options={teamMembers.map((m) => ({
                                    value: m.userId?.toString(),
                                    label: m.user ? cleanName(m.user.firstName, m.user.lastName) : m.userId?.toString(),
                                  }))}
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Email</label>
                                <input
                                  className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all dark:bg-gray-800 dark:text-gray-100 dark:border-gray-700 dark:placeholder-gray-500"
                                  value={contractDraft.email}
                                  onChange={(e) => handleContractDraftChange('email', e.target.value)}
                                  placeholder="example@email.com"
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Phone</label>
                                <input
                                  className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all dark:bg-gray-800 dark:text-gray-100 dark:border-gray-700 dark:placeholder-gray-500"
                                  value={contractDraft.phone}
                                  onChange={(e) => handleContractDraftChange('phone', e.target.value)}
                                  placeholder="+1 (555) 000-0000"
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Deal Value</label>
                                <div className="relative">
                                  <DollarSign size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500" />
                                  <input
                                    className="w-full bg-gray-50 border border-gray-100 rounded-xl pl-10 pr-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all dark:bg-gray-800 dark:text-gray-100 dark:border-gray-700"
                                    value={contractDraft.value}
                                    onChange={(e) => handleContractDraftChange('value', e.target.value)}
                                    placeholder="0.00"
                                  />
                                </div>
                              </div>
                              <div className="space-y-2">
                                <label className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Expected Close</label>
                                <DatePicker
                                  className="w-full"
                                  value={contractDraft.expectedCloseDate ? dayjs(contractDraft.expectedCloseDate) : null}
                                  onChange={(date) => handleContractDraftChange('expectedCloseDate', date ? date.toISOString() : '')}
                                  format="MMM D, YYYY"
                                  placeholder="Pick a date"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="space-y-6">
                            <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Source Details</h3>
                            <div className="grid grid-cols-2 gap-8">
                              <div className="space-y-2">
                                <label className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Source Channel</label>
                                <input
                                  className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all dark:bg-gray-800 dark:text-gray-100 dark:border-gray-700 dark:placeholder-gray-500"
                                  value={contractDraft.sourceChannel}
                                  onChange={(e) => handleContractDraftChange('sourceChannel', e.target.value)}
                                  placeholder="e.g. LinkedIn, Website"
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Channel ID</label>
                                <input
                                  className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all dark:bg-gray-800 dark:text-gray-100 dark:border-gray-700 dark:placeholder-gray-500"
                                  value={contractDraft.sourceChannelId}
                                  onChange={(e) => handleContractDraftChange('sourceChannelId', e.target.value)}
                                  placeholder="ID or URL"
                                />
                              </div>
                            </div>
                          </div>

                          {/* Save / Discard */}
                          <div className="flex items-center gap-4 pt-2 border-t border-gray-100 dark:border-gray-800">
                            <button
                              onClick={handleSaveContractDetails}
                              disabled={isSavingContract}
                              className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {isSavingContract ? (
                                <><Loader2 size={15} className="animate-spin" />Saving...</>
                              ) : contractSaved ? (
                                <><CheckCircle size={15} className="text-emerald-300" />Saved!</>
                              ) : (
                                'Save Changes'
                              )}
                            </button>
                            <button
                              onClick={() => {
                                setContractDraft({
                                  title: lead.title || '',
                                  ownerId: lead.ownerId || null,
                                  email: lead.email || '',
                                  phone: lead.phone || '',
                                  value: lead.value || '',
                                  expectedCloseDate: lead.expectedCloseDate || '',
                                  sourceChannel: lead.sourceChannel || '',
                                  sourceChannelId: lead.sourceChannelId || '',
                                });
                                setContractSaved(false);
                              }}
                              disabled={isSavingContract}
                              className="px-6 py-2.5 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 rounded-xl text-sm font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-all disabled:opacity-50"
                            >
                              Discard
                            </button>
                          </div>
                        </div>
                      )}

                      {activeTab === 'Documents' && (
                        <div className="space-y-6">
                          <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100 uppercase tracking-widest">Documents & Files</h3>
                            <button
                              onClick={() => { setSelectedFile(null); setShowUploadModal(true); }}
                              disabled={uploadDoc.isPending}
                              className={cn(
                                "flex items-center gap-2 text-indigo-600 font-bold text-sm hover:underline",
                                uploadDoc.isPending && "opacity-50 cursor-not-allowed"
                              )}
                            >
                              <Plus size={16} className={cn(uploadDoc.isPending && "animate-spin")} />
                              {uploadDoc.isPending ? "Uploading..." : "Upload File"}
                            </button>
                          </div>

                          {/* Upload File Modal */}
                          <AnimatePresence>
                            {showUploadModal && (
                              <>
                                <motion.div
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  exit={{ opacity: 0 }}
                                  onClick={() => setShowUploadModal(false)}
                                  className="fixed inset-0 bg-black/30 backdrop-blur-[2px] z-[200]"
                                />
                                <motion.div
                                  initial={{ opacity: 0, scale: 0.95 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.95 }}
                                  transition={{ duration: 0.15 }}
                                  className="fixed inset-0 z-[210] flex items-center justify-center p-4"
                                >
                                  <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-5" onClick={e => e.stopPropagation()}>
                                    <div className="flex items-center justify-between">
                                      <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Upload File</h3>
                                      <button onClick={() => setShowUploadModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
                                        <X size={18} />
                                      </button>
                                    </div>

                                    <input
                                      ref={fileInputRef}
                                      type="file"
                                      onChange={handleFileSelect}
                                      className="hidden"
                                      accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.png,.jpg,.jpeg,.gif,.zip,.rar"
                                    />

                                    {!selectedFile ? (
                                      <div
                                        onClick={() => fileInputRef.current?.click()}
                                        className="border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer hover:border-indigo-300 dark:hover:border-indigo-600 hover:bg-indigo-50/30 dark:hover:bg-indigo-900/10 transition-all group"
                                      >
                                        <div className="w-14 h-14 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600 mb-4 group-hover:scale-110 transition-transform">
                                          <Upload size={24} />
                                        </div>
                                        <p className="text-sm font-bold text-gray-700 dark:text-gray-300">Click to select a file</p>
                                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">PDF, DOC, XLS, PPT, Images, ZIP</p>
                                      </div>
                                    ) : (
                                      <div className="border border-gray-200 dark:border-gray-700 rounded-2xl p-4 flex items-center gap-4">
                                        <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 shrink-0">
                                          <FileText size={22} />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                          <p className="text-sm font-bold text-gray-900 dark:text-gray-100 truncate">{selectedFile.name}</p>
                                          <p className="text-xs text-gray-400 dark:text-gray-500 font-medium mt-0.5">{formatFileSize(selectedFile.size)} • {getFileType(selectedFile.name)}</p>
                                        </div>
                                        <button
                                          onClick={() => { setSelectedFile(null); fileInputRef.current.value = ''; }}
                                          className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors shrink-0"
                                        >
                                          <X size={16} />
                                        </button>
                                      </div>
                                    )}

                                    <div className="flex items-center gap-3 pt-2">
                                      <button
                                        onClick={() => setShowUploadModal(false)}
                                        className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-all"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        onClick={handleConfirmUpload}
                                        disabled={!selectedFile}
                                        className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed"
                                      >
                                        Upload
                                      </button>
                                    </div>
                                  </div>
                                </motion.div>
                              </>
                            )}
                          </AnimatePresence>

                          {isLoadingDocs ? (
                            <div className="py-12 flex items-center justify-center">
                              <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                            </div>
                          ) : (
                            <div className="grid grid-cols-3 gap-4">
                              {documents.map((doc) => (
                                <div key={doc._id} className="relative p-4 bg-gray-50 dark:bg-gray-800/50 rounded-2xl border border-gray-100 dark:border-gray-800 group cursor-pointer hover:bg-white dark:hover:bg-gray-800 hover:shadow-md transition-all">
                                  <div className="flex items-start justify-between mb-3">
                                    <div className="w-10 h-10 bg-white dark:bg-gray-700 rounded-lg flex items-center justify-center text-indigo-600 shadow-sm">
                                      <FileText size={20} />
                                    </div>
                                    <div className="relative">
                                      <button
                                        onClick={(e) => { e.stopPropagation(); setDocMenuId(docMenuId === doc._id ? null : doc._id); }}
                                        className="text-gray-300 dark:text-gray-600 hover:text-gray-600 dark:hover:text-gray-300 p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                                      >
                                        <MoreVertical size={16} />
                                      </button>
                                      {docMenuId === doc._id && (
                                        <>
                                          <div className="fixed inset-0 z-[50]" onClick={() => setDocMenuId(null)} />
                                          <div className="absolute right-0 top-8 z-[60] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl py-1 w-40 overflow-hidden">
                                            <button
                                              onClick={(e) => { e.stopPropagation(); handleDownloadDoc(doc); }}
                                              className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                                            >
                                              <Download size={15} className="text-gray-400" />
                                              Download
                                            </button>
                                            <button
                                              onClick={(e) => { e.stopPropagation(); handleDeleteDoc(doc._id); }}
                                              className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors"
                                            >
                                              <Trash2 size={15} />
                                              Delete
                                            </button>
                                          </div>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                  <p className="text-sm font-bold text-gray-900 dark:text-gray-100 truncate">{doc.name}</p>
                                  <p className="text-[10px] text-gray-400 dark:text-gray-500 font-bold mt-1 uppercase">{formatFileSize(doc.sizeBytes)} • {doc.fileType}</p>
                                </div>
                              ))}
                              {uploadDoc.isPending && (
                                <div className="p-4 bg-indigo-50/30 rounded-2xl border border-dashed border-indigo-200 flex flex-col items-center justify-center animate-pulse">
                                  <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mb-2" />
                                  <p className="text-[10px] text-indigo-600 font-bold uppercase">Uploading...</p>
                                </div>
                              )}
                              {documents.length === 0 && !uploadDoc.isPending && (
                                <div className="col-span-3 py-12 text-center text-gray-400 dark:text-gray-500">
                                  <FileText size={32} className="mx-auto mb-3 opacity-30" />
                                  <p className="text-sm font-medium">No documents uploaded yet.</p>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {activeTab === 'Milestones' && (
                        <div className="space-y-8">
                          <div className="flex items-center justify-between">
                            <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Project Milestones</h3>
                            <button
                              onClick={handleAddMilestone}
                              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                            >
                              <Plus size={18} />
                              Add Milestone
                            </button>
                          </div>
                          {/* Add Milestone Modal */}
                          <AnimatePresence>
                            {showMilestoneModal && (
                              <>
                                <motion.div
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 1 }}
                                  exit={{ opacity: 0 }}
                                  onClick={() => setShowMilestoneModal(false)}
                                  className="fixed inset-0 bg-black/30 backdrop-blur-[2px] z-[200]"
                                />
                                <motion.div
                                  initial={{ opacity: 0, scale: 0.95 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.95 }}
                                  transition={{ duration: 0.15 }}
                                  className="fixed inset-0 z-[210] flex items-center justify-center p-4"
                                >
                                  <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-5" onClick={e => e.stopPropagation()}>
                                    <div className="flex items-center justify-between">
                                      <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Add Milestone</h3>
                                      <button onClick={() => setShowMilestoneModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
                                        <X size={18} />
                                      </button>
                                    </div>

                                    <div className="space-y-4">
                                      <div>
                                        <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Title</label>
                                        <input
                                          autoFocus
                                          type="text"
                                          placeholder="Enter milestone title"
                                          value={newMilestone.title}
                                          onChange={e => setNewMilestone(prev => ({ ...prev, title: e.target.value }))}
                                          onKeyDown={e => e.key === 'Enter' && handleSaveMilestone()}
                                          className="w-full px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 dark:focus:border-indigo-600 transition-all dark:bg-gray-800 dark:placeholder-gray-500"
                                        />
                                      </div>

                                      <div>
                                        <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Due Date</label>
                                        <DatePicker
                                          className="w-full"
                                          value={newMilestone.date ? dayjs(newMilestone.date) : null}
                                          onChange={(date) => setNewMilestone(prev => ({ ...prev, date: date ? date.format('YYYY-MM-DD') : '' }))}
                                          format="MMM D, YYYY"
                                          placeholder="Pick due date"
                                        />
                                      </div>

                                      <div>
                                        <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Status</label>
                                        <Select
                                          showSearch
                                          filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
                                          value={newMilestone.status}
                                          onChange={(val) => setNewMilestone(prev => ({ ...prev, status: val }))}
                                          className="w-full"
                                          size="large"
                                          options={[
                                            { value: 'Pending', label: 'Pending' },
                                            { value: 'In Progress', label: 'In Progress' },
                                            { value: 'Completed', label: 'Completed' },
                                          ]}
                                        />
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-3 pt-2">
                                      <button
                                        onClick={() => setShowMilestoneModal(false)}
                                        className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-all"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        onClick={handleSaveMilestone}
                                        disabled={!newMilestone.title.trim()}
                                        className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed"
                                      >
                                        Add Milestone
                                      </button>
                                    </div>
                                  </div>
                                </motion.div>
                              </>
                            )}
                          </AnimatePresence>

                          {/* Edit Milestone Modal */}
                          <AnimatePresence>
                            {showEditMilestoneModal && editMilestone && (
                              <>
                                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowEditMilestoneModal(false)} className="fixed inset-0 bg-black/30 backdrop-blur-[2px] z-[200]" />
                                <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.15 }} className="fixed inset-0 z-[210] flex items-center justify-center p-4">
                                  <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-5" onClick={e => e.stopPropagation()}>
                                    <div className="flex items-center justify-between">
                                      <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Edit Milestone</h3>
                                      <button onClick={() => setShowEditMilestoneModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"><X size={18} /></button>
                                    </div>
                                    <div className="space-y-4">
                                      <div>
                                        <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Title</label>
                                        <input
                                          autoFocus
                                          type="text"
                                          value={editMilestone.title}
                                          onChange={e => setEditMilestone(p => ({ ...p, title: e.target.value }))}
                                          onKeyDown={e => e.key === 'Enter' && handleSaveEditMilestone()}
                                          className="w-full px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 dark:focus:border-indigo-600 transition-all dark:bg-gray-800"
                                        />
                                      </div>
                                      <div>
                                        <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Due Date</label>
                                        <DatePicker
                                          className="w-full"
                                          value={editMilestone.date ? dayjs(editMilestone.date) : null}
                                          onChange={(date) => setEditMilestone(p => ({ ...p, date: date ? date.format('YYYY-MM-DD') : '' }))}
                                          format="MMM D, YYYY"
                                          placeholder="Pick due date"
                                        />
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-3 pt-2">
                                      <button onClick={() => setShowEditMilestoneModal(false)} className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-all">Cancel</button>
                                      <button onClick={handleSaveEditMilestone} disabled={!editMilestone.title.trim() || updateMilestone.isPending} className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                                        {updateMilestone.isPending && <Loader2 size={14} className="animate-spin" />}
                                        Save Changes
                                      </button>
                                    </div>
                                  </div>
                                </motion.div>
                              </>
                            )}
                          </AnimatePresence>

                          {isLoadingMilestones ? (
                            <div className="py-12 flex items-center justify-center">
                              <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                            </div>
                          ) : (
                            <div className="space-y-4">
                              {milestones.map((m) => (
                                <div key={m._id} className="flex items-center justify-between p-4 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl shadow-sm hover:border-indigo-200 dark:hover:border-indigo-700 transition-all group">
                                  <div className="flex items-center gap-4">
                                    <div className={cn(
                                      "w-10 h-10 rounded-full flex items-center justify-center transition-colors",
                                      m.status === 'Completed' ? "bg-emerald-50 text-emerald-600" :
                                        m.status === 'In Progress' ? "bg-indigo-50 text-indigo-600" :
                                          "bg-gray-50 dark:bg-gray-800 text-gray-400 dark:text-gray-500 group-hover:bg-gray-100 dark:group-hover:bg-gray-700"
                                    )}>
                                      <Target size={20} />
                                    </div>
                                    <div>
                                      <h4 className="text-sm font-bold text-gray-900 dark:text-gray-100">{m.title}</h4>
                                      <p className="text-xs text-gray-400 dark:text-gray-500 font-medium">{formatMilestoneDate(m.dueDate)}</p>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Select
                                      showSearch
                                      filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
                                      value={m.status}
                                      onChange={(val) => updateMilestone.mutate({ milestoneId: m._id, status: val }, { onSuccess: () => toast.success('Milestone status updated') })}
                                      size="small"
                                      style={{ width: 110 }}
                                      options={[
                                        { value: 'Pending', label: 'Pending' },
                                        { value: 'In Progress', label: 'In Progress' },
                                        { value: 'Completed', label: 'Completed' },
                                      ]}
                                    />
                                    <button
                                      onClick={() => handleOpenEditMilestone(m)}
                                      className="p-1.5 rounded-lg text-gray-300 dark:text-gray-600 hover:text-indigo-500 hover:bg-indigo-50 transition-colors"
                                      title="Edit milestone"
                                    >
                                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>
                                    </button>
                                    <button
                                      onClick={() => deleteMilestone.mutate(m._id, { onSuccess: () => toast.success('Milestone deleted'), onError: (err) => toast.error(err.message || 'Failed to delete milestone') })}
                                      className="p-1.5 rounded-lg text-gray-300 dark:text-gray-600 hover:text-red-500 hover:bg-red-50 transition-colors"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                </div>
                              ))}
                              {milestones.length === 0 && (
                                <div className="py-12 text-center text-gray-400 dark:text-gray-500">
                                  <Target size={32} className="mx-auto mb-3 opacity-30" />
                                  <p className="text-sm font-medium">No milestones yet. Add one to track progress.</p>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {activeTab === 'Calls' && !hideTwilio && (
                        <div className="space-y-6">
                          <div className="flex items-center justify-between">
                            <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Calls</h3>
                            {teamId && leadId && (
                              <CallButton
                                teamId={String(teamId)}
                                leadId={String(leadId)}
                                leadPhone={lead?.phone || ''}
                                leadTitle={lead?.title || ''}
                              />
                            )}
                          </div>
                          {teamId && leadId && (
                            <CallsTab teamId={String(teamId)} leadId={String(leadId)} />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Email Detail Modal */}
          <AnimatePresence>
            {selectedEmailId && (
              <>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => { setSelectedEmailId(null); setShowReplyBox(false); setReplyBody(''); }}
                  className="fixed inset-0 bg-black/40 backdrop-blur-[2px] z-[220]"
                />
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 20 }}
                  transition={{ duration: 0.18 }}
                  className="fixed inset-0 z-[230] flex items-center justify-center p-4 pointer-events-none"
                >
                  <div
                    className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col pointer-events-auto"
                    onClick={e => e.stopPropagation()}
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/40 rounded-t-2xl shrink-0">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center text-indigo-600 text-sm font-black shrink-0">
                          {emailDetail?.senderName?.[0]?.toUpperCase() || emailDetail?.senderEmail?.[0]?.toUpperCase() || '?'}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-gray-900 dark:text-gray-100 truncate">{emailDetail?.senderName || emailDetail?.senderEmail}</p>
                          <p className="text-xs text-gray-400 dark:text-gray-500 truncate">{emailDetail?.senderEmail}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-xs text-gray-400 font-medium">
                          {emailDetail?.sentAt ? new Date(emailDetail.sentAt).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                        </span>
                        <button
                          onClick={() => { setSelectedEmailId(null); setShowReplyBox(false); setReplyBody(''); }}
                          className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-400 hover:text-gray-600 transition-colors"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    </div>

                    {/* Subject */}
                    <div className="px-6 py-3 border-b border-gray-100 dark:border-gray-800 shrink-0">
                      <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">{emailDetail?.subject || '(no subject)'}</h3>
                    </div>

                    {/* Body */}
                    <div className="px-6 py-5 flex-1 overflow-y-auto min-h-0">
                      {isLoadingDetail ? (
                        <div className="flex items-center gap-3 text-gray-400 py-10 justify-center">
                          <Loader2 size={18} className="animate-spin" />
                          <span className="text-sm">Loading email...</span>
                        </div>
                      ) : emailDetail?.bodyHtml ? (
                        <iframe
                          srcDoc={emailDetail.bodyHtml}
                          sandbox="allow-same-origin"
                          className="w-full border-0 min-h-[300px]"
                          style={{ height: '100%', minHeight: 300 }}
                          onLoad={e => {
                            try {
                              const doc = e.target.contentDocument;
                              if (doc) {
                                const h = doc.documentElement.scrollHeight;
                                e.target.style.height = Math.min(h, 500) + 'px';
                              }
                            } catch (_) {}
                          }}
                        />
                      ) : (
                        <pre className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap font-sans leading-relaxed">
                          {emailDetail?.body || '(empty)'}
                        </pre>
                      )}
                    </div>

                    {/* Reply section */}
                    <div className="border-t border-gray-100 dark:border-gray-800 px-6 py-4 shrink-0">
                      {!showReplyBox ? (
                        <button
                          onClick={() => setShowReplyBox(true)}
                          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-colors"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/></svg>
                          Reply
                        </button>
                      ) : (
                        <div className="space-y-3">
                          <div className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                            Replying to {emailDetail?.senderEmail}
                          </div>
                          <textarea
                            autoFocus
                            value={replyBody}
                            onChange={e => setReplyBody(e.target.value)}
                            rows={4}
                            className="w-full px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 dark:focus:border-indigo-600 transition-all dark:bg-gray-800 resize-none"
                            placeholder="Write your reply..."
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => { setShowReplyBox(false); setReplyBody(''); }}
                              className="px-4 py-2 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 rounded-xl text-sm font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-all"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={handleSendReply}
                              disabled={composeEmail.isPending || !replyBody.trim()}
                              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {composeEmail.isPending && <Loader2 size={13} className="animate-spin" />}
                              Send Reply
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>

          {/* Lost Reason Modal */}
          {showLostReasonModal && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[200]"
                onClick={() => { setShowLostReasonModal(false); setLostReason(''); }}
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-gray-900 rounded-2xl shadow-2xl z-[210] w-full max-w-md p-6"
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center text-red-600">
                    <XCircle size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Mark as Lost</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Why was this deal lost?</p>
                  </div>
                </div>
                <textarea
                  value={lostReason}
                  onChange={(e) => setLostReason(e.target.value)}
                  placeholder="e.g. Budget constraints, went with competitor, timing not right..."
                  className="w-full px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-300 dark:focus:border-red-700 resize-none h-24 mb-4 dark:bg-gray-800 dark:placeholder-gray-500"
                />
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => { setShowLostReasonModal(false); setLostReason(''); }}
                    className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      onMarkStatus?.({ leadId: lead._id || lead.id, status: 'lost', lostReason: lostReason || undefined });
                      setShowLostReasonModal(false);
                      setLostReason('');
                    }}
                    disabled={isMarkingStatus}
                    className="flex-1 px-4 py-2.5 bg-[#d32f2f] hover:bg-[#c62828] text-white rounded-xl text-sm font-bold transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {isMarkingStatus && <Loader2 size={14} className="animate-spin" />}
                    Mark as Lost
                  </button>
                </div>
              </motion.div>
            </>
          )}
        </>
      )}
    </AnimatePresence>,
    document.body
  );
};

const LeadDetailDrawer = ({ lead, onClose, onUpdate, onConvertToDeal }) => {
  const [activeTab, setActiveTab] = useState('Notes');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(lead?.title || '');
  const hideTwilio = useHideTwilio();

  useEffect(() => {
    setTitleDraft(lead?.title || '');
  }, [lead?._id, lead?.title]);

  if (!lead) return null;

  const handleChange = (field, value) => {
    onUpdate({ _id: lead._id, [field]: value });
  };

  const commitTitle = () => {
    setIsEditingTitle(false);
    const next = (titleDraft || '').trim();
    if (next && next !== lead?.title) {
      handleChange('title', next);
    } else {
      setTitleDraft(lead?.title || '');
    }
  };

  return (
    <AnimatePresence>
      {lead && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/20 backdrop-blur-[1px] z-40"
          />

          {/* Drawer */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'tween', duration: 0.3 }}
            className="fixed inset-y-0 right-0 w-full max-w-6xl bg-white dark:bg-gray-900 shadow-2xl z-50 flex overflow-hidden border-l border-gray-100 dark:border-gray-800 rounded-l-2xl"
          >
            {/* Left Sidebar of Drawer */}
            <div className="w-[320px] border-r border-gray-100 dark:border-gray-800 flex flex-col bg-gray-50/30 dark:bg-gray-800/30">
              <div className="p-6 flex items-center justify-between">
                {isEditingTitle ? (
                  <input
                    autoFocus
                    className="text-xl font-bold text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 border border-indigo-200 dark:border-indigo-700 rounded px-2 py-1 w-full focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    onBlur={commitTitle}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitTitle();
                      if (e.key === 'Escape') {
                        setTitleDraft(lead.title || '');
                        setIsEditingTitle(false);
                      }
                    }}
                  />
                ) : (
                  <h2
                    className="text-xl font-bold text-gray-900 dark:text-gray-100 truncate cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 rounded px-2 py-1 -ml-2 transition-colors"
                    onClick={() => setIsEditingTitle(true)}
                  >
                    {lead.title}
                  </h2>
                )}
                <Layout size={18} className="text-gray-400 dark:text-gray-500 cursor-pointer shrink-0 ml-2" />
              </div>

              <div className="flex-1 overflow-y-auto pl-8 pr-6 pt-2 pb-8 space-y-8">
                {/* DETAILS Section */}
                <div>
                  <h3 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] mb-6">Details</h3>
                  <div className="space-y-6">
                    <div className="flex items-center gap-3 text-sm text-gray-500 dark:text-gray-400 group cursor-pointer">
                      <Database size={16} className="text-gray-400 dark:text-gray-500 group-hover:text-indigo-600" />
                      <span className="group-hover:text-gray-900 dark:group-hover:text-gray-100">Add sequences</span>
                    </div>

                    {/* Labels Edit - Material Chip Input */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-3 text-sm text-gray-400 dark:text-gray-500">
                        <Tag size={16} className="text-gray-400 dark:text-gray-500" />
                        <span className="font-bold text-[10px] uppercase tracking-widest">Labels</span>
                      </div>
                      <div className="pl-7 border border-transparent rounded-lg px-2 py-1.5 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500 hover:border-gray-200 dark:hover:border-gray-700 transition-all cursor-text"
                        onClick={(e) => { const inp = e.currentTarget.querySelector('input'); if (inp) inp.focus(); }}
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          {lead.labels.map((label, idx) => (
                            <span key={idx} className="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 text-xs font-semibold rounded-full border border-indigo-200 dark:border-indigo-800 transition-all hover:bg-indigo-100 dark:hover:bg-indigo-900/40">
                              {label}
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleChange('labels', lead.labels.filter((_, i) => i !== idx)); }}
                                className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-indigo-200 dark:hover:bg-indigo-800 text-indigo-400 hover:text-red-500 transition-colors text-xs"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                          <input
                            className="flex-1 min-w-[80px] text-sm bg-transparent border-none focus:outline-none py-0.5 font-medium text-gray-900 dark:text-gray-100"
                            placeholder={lead.labels.length === 0 ? "Add labels..." : ""}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                const val = e.target.value.trim();
                                if (val) {
                                  handleChange('labels', [...lead.labels, val]);
                                  e.target.value = '';
                                }
                              }
                              if (e.key === 'Backspace' && !e.target.value && lead.labels.length > 0) {
                                handleChange('labels', lead.labels.slice(0, -1));
                              }
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Value Edit */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-3 text-sm text-gray-400 dark:text-gray-500">
                        <DollarSign size={16} className="text-gray-400 dark:text-gray-500" />
                        <span className="font-bold text-[10px] uppercase tracking-widest">Value</span>
                      </div>
                      <div className="pl-7">
                        <input
                          className="w-full text-sm bg-transparent border-b border-transparent hover:border-gray-200 dark:hover:border-gray-700 focus:border-indigo-500 focus:outline-none py-1 font-medium text-gray-900 dark:text-gray-100"
                          value={lead.value || ''}
                          onChange={(e) => handleChange('value', e.target.value)}
                          placeholder="Set lead value"
                        />
                      </div>
                    </div>

                    {/* Expected Close Date Edit */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-3 text-sm text-gray-400 dark:text-gray-500">
                        <Calendar size={16} className="text-gray-400 dark:text-gray-500" />
                        <span className="font-bold text-[10px] uppercase tracking-widest">Expected close date</span>
                      </div>
                      <div className="pl-7">
                        <DatePicker
                          className="w-full"
                          value={lead.expectedCloseDate ? dayjs(lead.expectedCloseDate) : null}
                          onChange={(date) => handleChange('expectedCloseDate', date ? date.toISOString() : '')}
                          format="MMM D, YYYY"
                          placeholder="Set close date"
                          variant="borderless"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-sm text-gray-900 dark:text-gray-100 font-medium pt-2">
                      <Users size={16} className="text-gray-400 dark:text-gray-500" />
                      <div className="flex items-center gap-1 group cursor-pointer">
                        <Select
                          showSearch
                          filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
                          value={lead.owner || 'HERAT SHAH'}
                          onChange={(val) => handleChange('owner', val)}
                          variant="borderless"
                          size="small"
                          options={[
                            { value: 'HERAT SHAH', label: 'HERAT SHAH' },
                            { value: 'SALES TEAM', label: 'SALES TEAM' },
                            { value: 'ADMIN', label: 'ADMIN' },
                          ]}
                        />
                      </div>
                    </div>


                    {/* Source Channel Edit */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-3 text-sm text-gray-400 dark:text-gray-500">
                        <MessageSquare size={16} className="text-gray-400 dark:text-gray-500" />
                        <span className="font-bold text-[10px] uppercase tracking-widest">Source channel</span>
                      </div>
                      <div className="pl-7">
                        <input
                          className="w-full text-sm bg-transparent border-b border-transparent hover:border-gray-200 dark:hover:border-gray-700 focus:border-indigo-500 focus:outline-none py-1 font-medium text-gray-900 dark:text-gray-100"
                          value={lead.sourceChannel || ''}
                          onChange={(e) => handleChange('sourceChannel', e.target.value)}
                          placeholder="Add source channel"
                        />
                      </div>
                    </div>

                    {/* Source Channel ID Edit */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-3 text-sm text-gray-400 dark:text-gray-500">
                        <Database size={16} className="text-gray-400 dark:text-gray-500" />
                        <span className="font-bold text-[10px] uppercase tracking-widest">Source channel ID</span>
                      </div>
                      <div className="pl-7">
                        <input
                          className="w-full text-sm bg-transparent border-b border-transparent hover:border-gray-200 dark:hover:border-gray-700 focus:border-indigo-500 focus:outline-none py-1 font-medium text-gray-900 dark:text-gray-100"
                          value={lead.sourceChannelId || ''}
                          onChange={(e) => handleChange('sourceChannelId', e.target.value)}
                          placeholder="Add source channel ID"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* PERSON Section */}
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">Person</h3>
                    <MoreHorizontal size={14} className="text-gray-300 dark:text-gray-600 cursor-pointer" />
                  </div>
                  <div className="space-y-6">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 text-sm font-bold">
                        {lead.title.charAt(0).toUpperCase()}
                      </div>
                      <span className="text-base font-bold text-gray-900 dark:text-gray-100">{lead.title}</span>
                    </div>

                    {/* Person Email Edit */}
                    <div className="flex items-center gap-3 text-sm text-gray-500 dark:text-gray-400 group">
                      <MessageSquare size={16} className="text-gray-400 dark:text-gray-500 group-hover:text-indigo-600" />
                      <input
                        className="flex-1 text-sm bg-transparent border-b border-transparent hover:border-gray-200 dark:hover:border-gray-700 focus:border-indigo-500 focus:outline-none py-1 font-medium text-gray-900 dark:text-gray-100"
                        value={lead.email || ''}
                        onChange={(e) => handleChange('email', e.target.value)}
                        placeholder="Add email"
                      />
                    </div>

                    {/* Person Phone Edit */}
                    <div className="flex items-center gap-3 text-sm text-gray-500 dark:text-gray-400 group">
                      <Clock size={16} className="text-gray-400 dark:text-gray-500 group-hover:text-indigo-600" />
                      <input
                        className="flex-1 text-sm bg-transparent border-b border-transparent hover:border-gray-200 dark:hover:border-gray-700 focus:border-indigo-500 focus:outline-none py-1 font-medium text-gray-900 dark:text-gray-100"
                        value={lead.phone || ''}
                        onChange={(e) => handleChange('phone', e.target.value)}
                        placeholder="Add phone"
                      />
                    </div>

                    {/* Twilio Call Action */}
                    {!hideTwilio && lead.teamId && lead._id && (
                      <div className="pt-1">
                        <CallButton
                          teamId={String(lead.teamId)}
                          leadId={String(lead._id)}
                          leadPhone={lead.phone || ''}
                          leadTitle={lead.title || ''}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* ORGANIZATION Section */}
                <div>
                  <h3 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] mb-4">Organization</h3>
                  <button className="text-indigo-600 text-sm font-bold hover:underline">+ Link an organization</button>
                </div>
              </div>

              {/* Bottom Actions */}
              <div className="p-6 border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900">
                <div className="flex items-center gap-3">
                  <button className="p-3 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-500 transition-colors">
                    <MoreHorizontal size={20} />
                  </button>
                  <button className="p-3 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-500 transition-colors">
                    <Layout size={20} />
                  </button>
                  <button
                    onClick={() => onConvertToDeal(lead)}
                    className="flex-1 bg-[#00916e] hover:bg-[#007a5c] text-white font-bold py-3 rounded-xl text-sm transition-colors shadow-sm"
                  >
                    Add to Pipeline
                  </button>
                </div>
              </div>
            </div>

            {/* Main Content Area of Drawer */}
            <div className="flex-1 flex flex-col bg-white dark:bg-gray-900">
              {/* Tabs */}
              <div className="flex border-b border-gray-100 dark:border-gray-800 pl-8 pr-8">
                {(hideTwilio
                  ? ['Details', 'Notes', 'Activity', 'Email', 'Files']
                  : ['Details', 'Notes', 'Activity', 'Email', 'Files', 'Calls']
                ).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={cn(
                      "px-4 py-4 text-sm font-bold transition-all relative",
                      activeTab === tab ? "text-indigo-600" : "text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
                    )}
                  >
                    <div className="flex items-center gap-2">
                      {tab === 'Details' && <Layout size={16} />}
                      {tab === 'Notes' && <FileText size={16} />}
                      {tab === 'Activity' && <Calendar size={16} />}
                      {tab === 'Email' && <MessageSquare size={16} />}
                      {tab === 'Files' && <Upload size={16} />}
                      {tab === 'Calls' && <PhoneCall size={16} />}
                      {tab}
                      {tab === 'Files' && <span className="bg-indigo-600 text-white text-[8px] px-1 rounded font-black">NEW</span>}
                      {tab === 'Calls' && <span className="bg-emerald-600 text-white text-[8px] px-1 rounded font-black">NEW</span>}
                    </div>
                    {activeTab === tab && (
                      <motion.div
                        layoutId="activeTab"
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600"
                      />
                    )}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto px-10 pt-10 pb-10 space-y-12">
                {activeTab === 'Details' && (
                  <div className="max-w-4xl space-y-10">
                    <div className="space-y-6">
                      <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Lead Information</h3>
                      <div className="grid grid-cols-2 gap-8">
                        <div className="space-y-2">
                          <label className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Title</label>
                          <input
                            className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                            value={lead.title}
                            onChange={(e) => handleChange('title', e.target.value)}
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Owner</label>
                          <Select
                            showSearch
                            filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
                            value={lead.owner || 'HERAT SHAH'}
                            onChange={(val) => handleChange('owner', val)}
                            className="w-full"
                            size="large"
                            options={[
                              { value: 'HERAT SHAH', label: 'HERAT SHAH' },
                              { value: 'SALES TEAM', label: 'SALES TEAM' },
                              { value: 'ADMIN', label: 'ADMIN' },
                            ]}
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Email</label>
                          <input
                            className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                            value={lead.email || ''}
                            onChange={(e) => handleChange('email', e.target.value)}
                            placeholder="example@email.com"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Phone</label>
                          <input
                            className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                            value={lead.phone || ''}
                            onChange={(e) => handleChange('phone', e.target.value)}
                            placeholder="+1 (555) 000-0000"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Deal Value</label>
                          <div className="relative">
                            <DollarSign size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500" />
                            <input
                              className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl pl-10 pr-4 py-3 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                              value={lead.value || ''}
                              onChange={(e) => handleChange('value', e.target.value)}
                              placeholder="0.00"
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Expected Close</label>
                          <DatePicker
                            className="w-full"
                            value={lead.expectedCloseDate ? dayjs(lead.expectedCloseDate) : null}
                            onChange={(date) => handleChange('expectedCloseDate', date ? date.toISOString() : '')}
                            format="MMM D, YYYY"
                            placeholder="Pick a date"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-6">
                      <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Source Details</h3>
                      <div className="grid grid-cols-2 gap-8">
                        <div className="space-y-2">
                          <label className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Source Channel</label>
                          <input
                            className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                            value={lead.sourceChannel || ''}
                            onChange={(e) => handleChange('sourceChannel', e.target.value)}
                            placeholder="e.g. LinkedIn, Website"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Channel ID</label>
                          <input
                            className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                            value={lead.sourceChannelId || ''}
                            onChange={(e) => handleChange('sourceChannelId', e.target.value)}
                            placeholder="ID or URL"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'Notes' && (
                  <div className="space-y-12">
                    {/* Note Input */}
                    <div className="bg-gray-50/50 dark:bg-gray-800/50 rounded-2xl border border-gray-100 dark:border-gray-800 p-4">
                      <textarea
                        placeholder="Take a note, @name..."
                        className="w-full bg-transparent border-none focus:ring-0 text-sm text-gray-600 dark:text-gray-400 placeholder:text-gray-400 dark:placeholder:text-gray-500 min-h-[80px] resize-none"
                      />
                    </div>

                    {/* Focus Section */}
                    <div className="space-y-4">
                      <div className="flex items-center gap-2 group cursor-pointer">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Focus</h3>
                        <ChevronRight size={18} className="text-gray-300 dark:text-gray-600 group-hover:text-gray-900 dark:group-hover:text-gray-100 transition-colors" />
                      </div>

                      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm p-4 max-w-md">
                        <div className="flex items-center gap-3 mb-4">
                          <div className="flex items-center gap-1 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-lg px-2 py-1.5">
                            <Clock size={14} className="text-gray-400 dark:text-gray-500" />
                            <ChevronDown size={12} className="text-gray-300 dark:text-gray-600" />
                          </div>
                          <div className="flex-1 border border-gray-100 dark:border-gray-700 rounded-lg px-3 py-1.5 text-sm text-gray-400 dark:text-gray-500">
                            Call
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {['In 1h', 'In 3h', 'Tomorrow', 'Next week'].map((time) => (
                            <button key={time} className="px-3 py-1.5 border border-gray-100 dark:border-gray-700 rounded-lg text-xs font-bold text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                              {time}
                            </button>
                          ))}
                          <button className="px-3 py-1.5 text-indigo-600 text-xs font-bold hover:underline">+ Other</button>
                        </div>
                      </div>
                    </div>

                    {/* History Section */}
                    <div className="space-y-6">
                      <div className="flex items-center gap-2 group cursor-pointer">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">History</h3>
                        <ChevronDown size={18} className="text-gray-300 dark:text-gray-600 group-hover:text-gray-900 dark:group-hover:text-gray-100 transition-colors" />
                      </div>

                      <div className="relative pl-8 space-y-8">
                        <div className="absolute left-3 top-2 bottom-2 w-px bg-gray-100 dark:bg-gray-800" />

                        <div className="relative">
                          <div className="absolute -left-[25px] top-1 w-4 h-4 rounded-full bg-white dark:bg-gray-900 border-2 border-gray-200 dark:border-gray-700 z-10" />
                          <div>
                            <h4 className="text-sm font-bold text-gray-900 dark:text-gray-100">Lead created</h4>
                            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                              March 24, 2026 at 10:52 AM <span className="mx-1">•</span> HERAT SHAH
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'Calls' && !hideTwilio && lead.teamId && lead._id && (
                  <CallsTab teamId={String(lead.teamId)} leadId={String(lead._id)} />
                )}
              </div>
            </div>

            {/* Close Button */}
            <button
              onClick={onClose}
              className="absolute top-6 right-8 p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full text-gray-400 dark:text-gray-500 transition-colors z-[60]"
            >
              <X size={24} />
            </button>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export const Settings = ({ teamId }) => {
  const [activeTab, setActiveTab] = useState('profile');
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN' || user?.teams?.find(t => t.id === teamId)?.role === 'ADMIN';

  // Profile
  const { data: me, isLoading: meLoading } = useMe();
  const updateProfile = useUpdateProfile();
  const updatePreferences = useUpdatePreferences();
  const [profileForm, setProfileForm] = useState({ firstName: '', lastName: '', phoneNumber: '' });
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState('');

  // Password change (admin only)
  const changePassword = useChangePassword();
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const handlePasswordChange = async () => {
    setPasswordError('');
    setPasswordSaved(false);
    if (passwordForm.newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters');
      return;
    }
    if (passwordForm.currentPassword === passwordForm.newPassword) {
      setPasswordError('New password must be different from current password');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('Passwords do not match');
      return;
    }
    try {
      await changePassword.mutateAsync({ currentPassword: passwordForm.currentPassword, newPassword: passwordForm.newPassword });
      setPasswordSaved(true);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setTimeout(() => setPasswordSaved(false), 3000);
    } catch (err) {
      setPasswordError(err.message || 'Failed to change password');
    }
  };

  // Org & Team name
  const { data: orgData } = useOrg();
  const { data: teamData } = useTeam(teamId);
  const updateOrg = useUpdateOrg();
  const updateTeam = useUpdateTeam(teamId);
  const [orgName, setOrgName] = useState('');
  const [teamName, setTeamName] = useState('');
  useEffect(() => { if (orgData?.name) setOrgName(orgData.name); }, [orgData]);
  useEffect(() => { if (teamData?.name) setTeamName(teamData.name); }, [teamData]);
  const handleOrgSave = async () => {
    if (!orgName.trim()) return;
    try {
      await updateOrg.mutateAsync({ name: orgName.trim() });
      toast.success('Organization name updated');
    } catch (err) { toast.error(err.message || 'Failed to update'); }
  };
  const handleTeamSave = async () => {
    if (!teamName.trim()) return;
    try {
      await updateTeam.mutateAsync({ name: teamName.trim() });
      toast.success('Team name updated');
    } catch (err) { toast.error(err.message || 'Failed to update'); }
  };

  useEffect(() => {
    if (me) {
      setProfileForm({ firstName: me.firstName || '', lastName: me.lastName || '', phoneNumber: me.phoneNumber || '' });
    }
  }, [me]);

  const handleProfileSave = async () => {
    setProfileError('');
    if (!profileForm.firstName.trim() || !profileForm.lastName.trim()) {
      setProfileError('First and last name are required.');
      return;
    }
    try {
      await updateProfile.mutateAsync(profileForm);
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2500);
      toast.success('Profile saved');
    } catch (err) {
      setProfileError(err.message);
    }
  };

  const handlePreferenceChange = async (key, value) => {
    try {
      await updatePreferences.mutateAsync({ [key]: value });
    } catch (err) {
      // silent fail — optimistic UI already reverted by react-query
    }
  };

  // Members state
  const MEMBERS_PAGE_SIZE = 10;
  const [membersPage, setMembersPage] = useState(1);
  const { data: membersData, isLoading: membersLoading } = useOrgMembersPaged(membersPage, MEMBERS_PAGE_SIZE);
  const members = membersData?.members || [];
  const membersTotal = membersData?.total || 0;
  const { data: allOrgMembers = [] } = useOrgMembers(); // for dropdowns (unpaginated)
  const { data: pendingInvites = [] } = usePendingInvites();
  const inviteMember = useInviteMember();
  const addMember = useAddMember();
  const removeMember = useRemoveMember();
  const changeRole = useChangeMemberRole();
  const changeMemberPassword = useChangeMemberPassword();
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [memberModalTab, setMemberModalTab] = useState('add'); // 'add' | 'invite'
  const [memberError, setMemberError] = useState('');
  // Add directly form
  const [addForm, setAddForm] = useState({ firstName: '', lastName: '', email: '', password: '', role: 'SALES_REP' });
  const [addFormErrors, setAddFormErrors] = useState({});
  const [addFormShowPassword, setAddFormShowPassword] = useState(false);
  // Edit member modal
  const [editingMember, setEditingMember] = useState(null);
  const [editMemberForm, setEditMemberForm] = useState({ role: 'SALES_REP', password: '', showPassword: false });
  const [editMemberError, setEditMemberError] = useState('');
  // Invite form
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('SALES_REP');
  const [inviteResult, setInviteResult] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const openMemberModal = () => {
    setAddForm({ firstName: '', lastName: '', email: '', password: '', role: 'SALES_REP' });
    setAddFormErrors({});
    setInviteEmail(''); setInviteRole('SALES_REP'); setInviteResult(null);
    setMemberError(''); setMemberModalTab('add'); setShowMemberModal(true);
  };

  const validateAddForm = () => {
    const errors = {};
    if (!addForm.firstName.trim()) errors.firstName = 'First name is required';
    else if (addForm.firstName.trim().length < 2) errors.firstName = 'Must be at least 2 characters';
    if (!addForm.lastName.trim()) errors.lastName = 'Last name is required';
    else if (addForm.lastName.trim().length < 2) errors.lastName = 'Must be at least 2 characters';
    if (!addForm.email.trim()) errors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addForm.email.trim())) errors.email = 'Enter a valid email address';
    else if (members.some(m => m.email?.toLowerCase() === addForm.email.trim().toLowerCase()) || allOrgMembers.some(m => m.email?.toLowerCase() === addForm.email.trim().toLowerCase())) errors.email = 'A member with this email already exists';
    if (!addForm.password) errors.password = 'Password is required';
    else if (addForm.password.length < 8) errors.password = 'Must be at least 8 characters';
    return errors;
  };

  const handleAddMemberDirectly = async () => {
    if (addMember.isPending) return;
    setMemberError('');
    const errors = validateAddForm();
    setAddFormErrors(errors);
    if (Object.keys(errors).length > 0) return;
    try {
      await addMember.mutateAsync(addForm);
      setShowMemberModal(false);
      toast.success('Member added');
    } catch (err) {
      setMemberError(err.message);
    }
  };

  const handleInvite = async () => {
    setMemberError('');
    if (!inviteEmail.trim()) return;
    try {
      const result = await inviteMember.mutateAsync({ email: inviteEmail.trim(), role: inviteRole });
      setInviteResult(result);
      toast.success('Invite sent');
    } catch (err) {
      setMemberError(err.message);
    }
  };

  const handleCopyLink = (url) => {
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleRemoveMember = async (memberId) => {
    if (!confirm('Remove this member from the organization?')) return;
    try {
      await removeMember.mutateAsync(memberId);
      toast.success('Member removed');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleRoleChange = async (memberId, role) => {
    try {
      await changeRole.mutateAsync({ userId: memberId, role });
      toast.success('Role updated');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openEditMemberModal = (member) => {
    setEditingMember(member);
    setEditMemberForm({ role: member.role, password: '', showPassword: false });
    setEditMemberError('');
  };

  const handleSaveEditMember = async () => {
    setEditMemberError('');
    try {
      if (editMemberForm.role !== editingMember.role) {
        await changeRole.mutateAsync({ userId: editingMember.id, role: editMemberForm.role });
      }
      if (editMemberForm.password.trim()) {
        if (editMemberForm.password.length < 8) {
          setEditMemberError('Password must be at least 8 characters');
          return;
        }
        await changeMemberPassword.mutateAsync({ userId: editingMember.id, password: editMemberForm.password });
      }
      toast.success('Member updated');
      setEditingMember(null);
    } catch (err) {
      setEditMemberError(err.message);
    }
  };

  // Custom Roles
  const { data: customRoles = [] } = useCustomRoles();
  const createCustomRole = useCreateCustomRole();
  const deleteCustomRole = useDeleteCustomRole();
  const [newRoleName, setNewRoleName] = useState('');
  const [roleError, setRoleError] = useState('');
  const [showAddRole, setShowAddRole] = useState(false);

  const handleAddCustomRole = async () => {
    setRoleError('');
    if (!newRoleName.trim()) return;
    try {
      await createCustomRole.mutateAsync(newRoleName.trim());
      setNewRoleName('');
      setShowAddRole(false);
      toast.success('Role created');
    } catch (err) {
      setRoleError(err.message);
    }
  };

  const handleDeleteCustomRole = async (roleId) => {
    try {
      await deleteCustomRole.mutateAsync(roleId);
      toast.success('Role deleted');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const roleOptions = [
    { value: 'SALES_REP', label: 'Sales Rep' },
    { value: 'MANAGER', label: 'Manager' },
    { value: 'ADMIN', label: 'Admin' },
    ...customRoles.map((r) => ({ value: r.name, label: r.name })),
  ];

  const { data: teamSettings } = useTeamSettings(teamId);
  const updateTeamSettings = useUpdateTeamSettings(teamId);
  const settings = teamSettings || { autoAddToPipeline: false };
  const setSettings = (newSettings) => {
    updateTeamSettings.mutate(newSettings, { onSuccess: () => toast.success('Settings saved'), onError: (err) => toast.error(err.message || 'Failed to save settings') });
  };
  const { data: pipelines = [] } = usePipelines(teamId);
  const createPipelineMutation = useCreatePipeline(teamId);
  const updatePipelineMutation = useUpdatePipeline(teamId);
  const deletePipelineMutation = useDeletePipeline(teamId);
  const addStageMutation = useAddStage(teamId);
  const updateStageMutation = useUpdateStage(teamId);
  const deleteStageMutation = useDeleteStage(teamId);

  const addPipeline = () => {
    createPipelineMutation.mutate({ name: 'New Pipeline' }, { onSuccess: () => toast.success('Pipeline created'), onError: (err) => toast.error(err.message || 'Failed to create pipeline') });
  };

  const removePipeline = (id) => {
    deletePipelineMutation.mutate(id, { onSuccess: () => toast.success('Pipeline deleted'), onError: (err) => toast.error(err.message || 'Failed to delete pipeline') });
  };

  const updatePipelineName = (id, name) => {
    updatePipelineMutation.mutate({ pipelineId: id, data: { name } }, { onSuccess: () => toast.success('Pipeline updated'), onError: (err) => toast.error(err.message || 'Failed to update pipeline') });
  };

  const addStage = (pipelineId) => {
    addStageMutation.mutate({ pipelineId, name: 'New Stage' }, { onSuccess: () => toast.success('Stage added'), onError: (err) => toast.error(err.message || 'Failed to add stage') });
  };

  const removeStage = (pipelineId, stageId) => {
    deleteStageMutation.mutate({ pipelineId, stageId }, { onSuccess: () => toast.success('Stage deleted'), onError: (err) => toast.error(err.message || 'Failed to delete stage') });
  };

  const updateStageName = (pipelineId, stageId, name) => {
    updateStageMutation.mutate({ pipelineId, stageId, name }, { onSuccess: () => toast.success('Stage updated'), onError: (err) => toast.error(err.message || 'Failed to update stage') });
  };

  // Projects
  const PROJECTS_PAGE_SIZE = 10;
  const [projectsPage, setProjectsPage] = useState(1);
  const { data: projectsData, isLoading: projectsLoading } = useProjectsPaged(teamId, projectsPage, PROJECTS_PAGE_SIZE);
  const projects = projectsData?.projects || [];
  const projectsTotal = projectsData?.total || 0;
  const createProject = useCreateProject(teamId);
  const updateProject = useUpdateProject(teamId);
  const deleteProject = useDeleteProject(teamId);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [projectForm, setProjectForm] = useState({
    name: '', description: '', status: 'ACTIVE', priority: 'MEDIUM',
    startDate: '', endDate: '', memberIds: [],
  });
  const [projectError, setProjectError] = useState('');

  const openNewProjectModal = () => {
    setEditingProject(null);
    setProjectForm({ name: '', description: '', status: 'ACTIVE', priority: 'MEDIUM', startDate: '', endDate: '', memberIds: [] });
    setProjectError('');
    setShowProjectModal(true);
  };

  const openEditProjectModal = (project) => {
    setEditingProject(project);
    setProjectForm({
      name: project.name || '',
      description: project.description || '',
      status: project.status || 'ACTIVE',
      priority: project.priority || 'MEDIUM',
      startDate: project.startDate ? new Date(project.startDate).toISOString().split('T')[0] : '',
      endDate: project.endDate ? new Date(project.endDate).toISOString().split('T')[0] : '',
      memberIds: (project.members || []).map(m => m.userId?.toString() || m.userId),
    });
    setProjectError('');
    setShowProjectModal(true);
  };

  const handleSaveProject = async () => {
    setProjectError('');
    if (!projectForm.name.trim()) { setProjectError('Project name is required'); return; }
    try {
      if (editingProject) {
        await updateProject.mutateAsync({
          projectId: editingProject._id || editingProject.id,
          data: { ...projectForm, startDate: projectForm.startDate || null, endDate: projectForm.endDate || null },
        });
      } else {
        await createProject.mutateAsync({
          ...projectForm, startDate: projectForm.startDate || null, endDate: projectForm.endDate || null,
        });
      }
      setShowProjectModal(false);
      toast.success(editingProject ? 'Project updated' : 'Project created');
    } catch (err) {
      setProjectError(err.message);
    }
  };

  const handleDeleteProject = async (projectId) => {
    if (!confirm('Delete this project? This action cannot be undone.')) return;
    try {
      await deleteProject.mutateAsync(projectId);
      toast.success('Project deleted');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const statusColors = {
    ACTIVE: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400',
    ON_HOLD: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400',
    COMPLETED: 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400',
    ARCHIVED: 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400',
  };

  const priorityColors = {
    HIGH: 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400',
    MEDIUM: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400',
    LOW: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400',
  };

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-4xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">Settings</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-2 font-medium">Configure your CRM preferences and pipelines.</p>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-8 border-b border-gray-200 dark:border-gray-700">
        {(['profile', ...(isAdmin ? ['members', 'pipeline', 'projects', 'dashboard', 'followup'] : [])]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              "pb-4 text-sm font-bold uppercase tracking-widest transition-all relative",
              activeTab === tab
                ? "text-indigo-600"
                : "text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
            )}
          >
            {tab}
            {activeTab === tab && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600 rounded-full" />
            )}
          </button>
        ))}
      </div>

      <div className="pt-4">
        {activeTab === 'members' && (
          <section className="space-y-8">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Organization Members</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">{membersTotal} member{membersTotal !== 1 ? 's' : ''} in your organization</p>
              </div>
              {isAdmin && (
                <button
                  onClick={openMemberModal}
                  className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                >
                  <UserPlus size={16} />
                  Add Member
                </button>
              )}
            </div>

            {/* Members List */}
            <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
              {membersLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 size={24} className="animate-spin text-indigo-400" />
                </div>
              ) : (
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50">
                      <th className="text-left px-6 py-3 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Member</th>
                      <th className="text-left px-6 py-3 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Role</th>
                      <th className="text-left px-6 py-3 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Joined</th>
                      {isAdmin && <th className="px-6 py-3" />}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                    {members.map((member) => {
                      const cleanFirst = (member.firstName || '').trim();
                      const cleanLast = (member.lastName || '').trim() === '-' ? '' : (member.lastName || '').trim();
                      const initials = `${cleanFirst?.[0] || ''}${cleanLast?.[0] || ''}`.toUpperCase();
                      const isSelf = member.id?.toString() === user?.id?.toString() || member.id?.toString() === user?._id?.toString();
                      return (
                        <tr key={member.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/50 transition-colors">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-black shrink-0">
                                {initials}
                              </div>
                              <div>
                                <p className="text-sm font-bold text-gray-900 dark:text-gray-100">{cleanName(member.firstName, member.lastName)} {isSelf && <span className="text-[10px] font-black text-indigo-500 bg-indigo-50 px-1.5 py-0.5 rounded ml-1">You</span>}</p>
                                <p className="text-xs text-gray-400 dark:text-gray-500">{member.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className={cn(
                              "text-[10px] font-black px-2.5 py-1 rounded-lg uppercase tracking-wider",
                              member.role === 'ADMIN' ? "bg-indigo-50 text-indigo-600" :
                                member.role === 'MANAGER' ? "bg-emerald-50 text-emerald-600" :
                                  member.role === 'SALES_REP' ? "bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400" :
                                    "bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400"
                            )}>
                              {member.role === 'SALES_REP' ? 'Sales Rep' : member.role === 'MANAGER' ? 'Manager' : member.role === 'ADMIN' ? 'Admin' : member.role}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-xs text-gray-400 dark:text-gray-500 font-medium">
                            {member.createdAt ? new Date(member.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
                          </td>
                          {isAdmin && (
                            <td className="px-6 py-4 text-right">
                              {!isSelf && (
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    onClick={() => openEditMemberModal(member)}
                                    className="p-1.5 text-gray-300 hover:text-indigo-500 hover:bg-indigo-50 rounded-lg transition-all"
                                    title="Edit member"
                                  >
                                    <Pencil size={15} />
                                  </button>
                                  <button
                                    onClick={() => handleRemoveMember(member.id)}
                                    disabled={removeMember.isPending}
                                    className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all disabled:opacity-50"
                                    title="Remove member"
                                  >
                                    {removeMember.isPending ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                                  </button>
                                </div>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Members Pagination */}
            {!membersLoading && membersTotal > MEMBERS_PAGE_SIZE && (
              <div className="flex justify-center">
                <Pagination
                  current={membersPage}
                  pageSize={MEMBERS_PAGE_SIZE}
                  total={membersTotal}
                  onChange={(page) => setMembersPage(page)}
                  showSizeChanger={false}
                  showTotal={(total, range) => `${range[0]}–${range[1]} of ${total} members`}
                />
              </div>
            )}

            {/* Pending Invites */}
            {isAdmin && pendingInvites.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-sm font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Pending Invites</h3>
                <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden divide-y divide-gray-50 dark:divide-gray-800">
                  {pendingInvites.map((invite) => (
                    <div key={invite.id} className="flex items-center justify-between px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center shrink-0">
                          <Mail size={16} />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-gray-700 dark:text-gray-300">{invite.email}</p>
                          <p className="text-xs text-gray-400 dark:text-gray-500">Expires {new Date(invite.expiresAt).toLocaleDateString()}</p>
                        </div>
                      </div>
                      <span className="text-[10px] font-black px-2.5 py-1 rounded-lg bg-amber-50 text-amber-600 uppercase tracking-wider">
                        Pending
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Edit Member Modal */}
            <AnimatePresence>
              {editingMember && (
                <>
                  <motion.div
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    onClick={() => setEditingMember(null)}
                    className="fixed inset-0 bg-black/30 backdrop-blur-[2px] z-[200]"
                  />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="fixed inset-0 z-[210] flex items-center justify-center p-4"
                  >
                    <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-sm" onClick={e => e.stopPropagation()}>
                      <div className="flex items-center justify-between px-6 pt-6 pb-4">
                        <div>
                          <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Edit Member</h3>
                          <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{editingMember.firstName} {editingMember.lastName}</p>
                        </div>
                        <button onClick={() => setEditingMember(null)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
                          <X size={18} />
                        </button>
                      </div>
                      <div className="px-6 pb-6 space-y-4">
                        {editMemberError && (
                          <p className="text-xs font-bold text-red-500 bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-lg">{editMemberError}</p>
                        )}
                        <div>
                          <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Role</label>
                          <Select
                            showSearch
                            filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
                            value={editMemberForm.role}
                            onChange={(val) => setEditMemberForm(f => ({ ...f, role: val }))}
                            className="w-full"
                            size="large"
                            options={roleOptions}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">New Password <span className="normal-case font-medium text-gray-400">(leave blank to keep current)</span></label>
                          <div className="relative">
                            <input
                              type={editMemberForm.showPassword ? 'text' : 'password'}
                              placeholder="Min 8 characters"
                              value={editMemberForm.password}
                              onChange={e => setEditMemberForm(f => ({ ...f, password: e.target.value }))}
                              className="w-full px-3 py-2.5 pr-10 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 transition-all"
                            />
                            <button
                              type="button"
                              onClick={() => setEditMemberForm(f => ({ ...f, showPassword: !f.showPassword }))}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                            >
                              {editMemberForm.showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                          </div>
                        </div>
                        <div className="flex gap-3 pt-2">
                          <button onClick={() => setEditingMember(null)} className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-all">
                            Cancel
                          </button>
                          <button
                            onClick={handleSaveEditMember}
                            disabled={changeRole.isPending || changeMemberPassword.isPending}
                            className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                          >
                            {(changeRole.isPending || changeMemberPassword.isPending) ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}
                            Save Changes
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>

            {/* Add / Invite Member Modal */}
            <AnimatePresence>
              {showMemberModal && (
                <>
                  <motion.div
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    onClick={() => setShowMemberModal(false)}
                    className="fixed inset-0 bg-black/30 backdrop-blur-[2px] z-[200]"
                  />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="fixed inset-0 z-[210] flex items-center justify-center p-4"
                  >
                    <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-md" onClick={e => e.stopPropagation()}>
                      {/* Modal Header */}
                      <div className="flex items-center justify-between px-6 pt-6 pb-4">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Add Member</h3>
                        <button onClick={() => setShowMemberModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
                          <X size={18} />
                        </button>
                      </div>

                      <div className="p-6 space-y-4">
                        {memberError && (
                          <p className="text-xs font-bold text-red-500 bg-red-50 px-3 py-2 rounded-lg">{memberError}</p>
                        )}

                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">First Name</label>
                                <input
                                  autoFocus
                                  type="text"
                                  placeholder="John"
                                  value={addForm.firstName}
                                  onChange={e => { setAddForm(f => ({ ...f, firstName: e.target.value })); setAddFormErrors(er => ({ ...er, firstName: undefined })); }}
                                  className={`w-full px-3 py-2.5 border ${addFormErrors.firstName ? 'border-red-400 focus:ring-red-500/20 focus:border-red-300' : 'border-gray-200 dark:border-gray-700 focus:ring-indigo-500/20 focus:border-indigo-300'} rounded-xl text-sm font-medium text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 transition-all`}
                                />
                                {addFormErrors.firstName && <p className="text-xs text-red-500 mt-1">{addFormErrors.firstName}</p>}
                              </div>
                              <div>
                                <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Last Name</label>
                                <input
                                  type="text"
                                  placeholder="Doe"
                                  value={addForm.lastName}
                                  onChange={e => { setAddForm(f => ({ ...f, lastName: e.target.value })); setAddFormErrors(er => ({ ...er, lastName: undefined })); }}
                                  className={`w-full px-3 py-2.5 border ${addFormErrors.lastName ? 'border-red-400 focus:ring-red-500/20 focus:border-red-300' : 'border-gray-200 dark:border-gray-700 focus:ring-indigo-500/20 focus:border-indigo-300'} rounded-xl text-sm font-medium text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 transition-all`}
                                />
                                {addFormErrors.lastName && <p className="text-xs text-red-500 mt-1">{addFormErrors.lastName}</p>}
                              </div>
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Email</label>
                              <input
                                type="email"
                                placeholder="john@company.com"
                                value={addForm.email}
                                onChange={e => { setAddForm(f => ({ ...f, email: e.target.value })); setAddFormErrors(er => ({ ...er, email: undefined })); }}
                                className={`w-full px-3 py-2.5 border ${addFormErrors.email ? 'border-red-400 focus:ring-red-500/20 focus:border-red-300' : 'border-gray-200 dark:border-gray-700 focus:ring-indigo-500/20 focus:border-indigo-300'} rounded-xl text-sm font-medium text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 transition-all`}
                              />
                              {addFormErrors.email && <p className="text-xs text-red-500 mt-1">{addFormErrors.email}</p>}
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Password</label>
                              <div className="relative">
                                <input
                                  type={addFormShowPassword ? 'text' : 'password'}
                                  placeholder="Min 8 characters"
                                  value={addForm.password}
                                  onChange={e => { setAddForm(f => ({ ...f, password: e.target.value })); setAddFormErrors(er => ({ ...er, password: undefined })); }}
                                  className={`w-full px-3 py-2.5 pr-10 border ${addFormErrors.password ? 'border-red-400 focus:ring-red-500/20 focus:border-red-300' : 'border-gray-200 dark:border-gray-700 focus:ring-indigo-500/20 focus:border-indigo-300'} rounded-xl text-sm font-medium text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 transition-all`}
                                />
                                <button
                                  type="button"
                                  onClick={() => setAddFormShowPassword(v => !v)}
                                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                                >
                                  {addFormShowPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                              </div>
                              {addFormErrors.password && <p className="text-xs text-red-500 mt-1">{addFormErrors.password}</p>}
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Role</label>
                              <Select
                                showSearch
                                filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
                                value={addForm.role}
                                onChange={(val) => setAddForm(f => ({ ...f, role: val }))}
                                className="w-full"
                                size="large"
                                options={roleOptions}
                              />
                            </div>
                            <div className="flex gap-3 pt-2">
                              <button onClick={() => setShowMemberModal(false)} className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-all">
                                Cancel
                              </button>
                              <button
                                onClick={handleAddMemberDirectly}
                                disabled={addMember.isPending}
                                className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                              >
                                {addMember.isPending ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
                                Add Member
                              </button>
                            </div>
                      </div>
                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>

            {/* Custom Roles Section */}
            <div className="pt-6 border-t border-gray-100 dark:border-gray-800 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Roles</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Manage custom roles for your organization members.</p>
                </div>
                <button
                  onClick={() => { setShowAddRole(!showAddRole); setNewRoleName(''); setRoleError(''); }}
                  className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                >
                  <Plus size={16} />
                  Add Role
                </button>
              </div>

              {/* Add New Role - toggle */}
              {showAddRole && (
                <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm p-6 space-y-4">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">Add New Role</h3>
                  {roleError && (
                    <p className="text-xs font-bold text-red-500 bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-lg">{roleError}</p>
                  )}
                  <div className="flex gap-3">
                    <input
                      type="text"
                      autoFocus
                      placeholder='e.g. "SDR" or "Account Executive"'
                      value={newRoleName}
                      maxLength={50}
                      onChange={(e) => { setNewRoleName(e.target.value); setRoleError(''); }}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddCustomRole()}
                      className="flex-1 px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 transition-all"
                    />
                    <button
                      onClick={handleAddCustomRole}
                      disabled={!newRoleName.trim() || createCustomRole.isPending}
                      className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {createCustomRole.isPending ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                      Save
                    </button>
                    <button
                      onClick={() => { setShowAddRole(false); setNewRoleName(''); setRoleError(''); }}
                      className="px-4 py-2.5 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 rounded-xl text-sm font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-all"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* Existing Custom Roles */}
              <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50">
                  <h3 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Custom Roles</h3>
                </div>
                {customRoles.length === 0 ? (
                  <div className="px-6 py-8 text-center">
                    <p className="text-sm text-gray-400 dark:text-gray-500">No custom roles yet.</p>
                  </div>
                ) : (
                  <ul className="divide-y divide-gray-50 dark:divide-gray-800">
                    {customRoles.map((role) => (
                      <li key={role.id} className="flex items-center justify-between px-6 py-3">
                        <div className="flex items-center gap-3">
                          <span className="text-[10px] font-black px-2.5 py-1 rounded-lg bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400 uppercase tracking-wider">
                            {role.name}
                          </span>
                        </div>
                        <button
                          onClick={() => handleDeleteCustomRole(role.id)}
                          disabled={deleteCustomRole.isPending}
                          className="p-1.5 text-gray-300 dark:text-gray-600 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all disabled:opacity-50"
                          title="Delete role"
                        >
                          {deleteCustomRole.isPending ? <Loader2 size={15} className="animate-spin" /> : <X size={15} />}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'pipeline' && (
          <section className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Pipeline Management</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">Create and customize your sales workflows.</p>
              </div>
              <button
                onClick={addPipeline}
                disabled={createPipelineMutation.isPending}
                className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {createPipelineMutation.isPending ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />}
                {createPipelineMutation.isPending ? 'Adding...' : 'Add Pipeline'}
              </button>
            </div>

            <div className="space-y-6">
              {pipelines.map((pipeline) => {
                const pipelineId = pipeline._id || pipeline.id;
                return (
                <div key={pipelineId} className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
                  <div className="p-6 bg-gray-50/50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                    <div className="flex items-center gap-3 flex-1">
                      <GripVertical className="text-gray-300 dark:text-gray-600 cursor-grab" size={20} />
                      <input
                        type="text"
                        defaultValue={pipeline.name}
                        onBlur={(e) => { if (e.target.value !== pipeline.name) updatePipelineName(pipelineId, e.target.value); }}
                        className="bg-transparent text-lg font-bold text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 rounded px-2 py-1 flex-1"
                      />
                    </div>
                    <button
                      onClick={() => removePipeline(pipelineId)}
                      disabled={deletePipelineMutation.isPending}
                      className="p-2 text-gray-400 dark:text-gray-500 hover:text-rose-500 transition-colors disabled:opacity-50"
                    >
                      {deletePipelineMutation.isPending ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />}
                    </button>
                  </div>

                  <div className="p-6 space-y-4">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Stages</h4>
                      <button
                        onClick={() => addStage(pipelineId)}
                        disabled={addStageMutation.isPending}
                        className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 disabled:opacity-50"
                      >
                        {addStageMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                        Add Stage
                      </button>
                    </div>

                    <div className="space-y-2">
                      {pipeline.stages.map((stage, index) => {
                        const stageId = stage._id || stage.id;
                        return (
                        <div key={stageId} className="flex items-center gap-3 group">
                          <div className="flex items-center justify-center w-6 h-6 rounded-full bg-gray-100 dark:bg-gray-800 text-[10px] font-bold text-gray-500 dark:text-gray-400">
                            {index + 1}
                          </div>
                          <input
                            type="text"
                            defaultValue={stage.name}
                            onBlur={(e) => { if (e.target.value !== stage.name) updateStageName(pipelineId, stageId, e.target.value); }}
                            className="flex-1 text-sm font-semibold text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 border border-transparent dark:border-transparent focus:border-indigo-500 focus:bg-white dark:focus:bg-gray-700 focus:outline-none rounded-lg px-3 py-2 transition-all"
                          />
                          <button
                            onClick={() => removeStage(pipelineId, stageId)}
                            disabled={deleteStageMutation.isPending}
                            className="p-2 text-gray-300 dark:text-gray-600 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-all disabled:opacity-50"
                          >
                            {deleteStageMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                          </button>
                        </div>
                      );
                      })}
                    </div>
                  </div>
                </div>
              );
              })}
            </div>
          </section>
        )}

        {activeTab === 'profile' && (
          <div className="space-y-12">
            <section>
              <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-6">Profile Settings</h2>
              {meLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 size={24} className="animate-spin text-indigo-400" />
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">First Name</label>
                      <input
                        type="text"
                        value={profileForm.firstName}
                        onChange={(e) => setProfileForm((f) => ({ ...f, firstName: e.target.value }))}
                        className="w-full px-4 py-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Last Name</label>
                      <input
                        type="text"
                        value={profileForm.lastName}
                        onChange={(e) => setProfileForm((f) => ({ ...f, lastName: e.target.value }))}
                        className="w-full px-4 py-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all"
                      />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <label className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Email Address</label>
                      <input
                        type="email"
                        value={me?.email || ''}
                        disabled
                        className="w-full px-4 py-2.5 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-500 dark:text-gray-400 cursor-not-allowed"
                      />
                    </div>
                    {/* <div className="space-y-2 md:col-span-2">
                      <label className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Phone Number <span className="text-gray-400 normal-case tracking-normal">(used for &ldquo;Call via My Phone&rdquo;)</span></label>
                      <input
                        type="tel"
                        value={profileForm.phoneNumber}
                        onChange={(e) => setProfileForm((f) => ({ ...f, phoneNumber: e.target.value }))}
                        placeholder="+91 98765 43210"
                        className="w-full px-4 py-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all"
                      />
                    </div> */}
                  </div>
                  <div className="mt-4 flex items-center gap-3">
                    <button
                      onClick={handleProfileSave}
                      disabled={updateProfile.isPending}
                      className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-60"
                    >
                      {updateProfile.isPending ? <Loader2 size={14} className="animate-spin" /> : null}
                      Save Changes
                    </button>
                    {profileSaved && <span className="text-sm text-emerald-600 font-semibold">Saved!</span>}
                    {profileError && <span className="text-sm text-red-500 font-semibold">{profileError}</span>}
                  </div>
                </>
              )}
            </section>

              <section className="pt-8 border-t border-gray-100 dark:border-gray-800">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
                    <Shield size={20} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Update Password</h2>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Change your account password</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Current Password</label>
                    <div className="relative">
                      <input
                        type={showCurrentPassword ? 'text' : 'password'}
                        value={passwordForm.currentPassword}
                        onChange={(e) => setPasswordForm((f) => ({ ...f, currentPassword: e.target.value }))}
                        placeholder="Enter current password"
                        className="w-full px-4 py-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all pr-12"
                      />
                      <button type="button" onClick={() => setShowCurrentPassword(!showCurrentPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">New Password</label>
                    <div className="relative">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={passwordForm.newPassword}
                        onChange={(e) => setPasswordForm((f) => ({ ...f, newPassword: e.target.value }))}
                        placeholder="At least 8 characters"
                        className="w-full px-4 py-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all pr-12"
                      />
                      <button type="button" onClick={() => setShowNewPassword(!showNewPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Confirm New Password</label>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={passwordForm.confirmPassword}
                        onChange={(e) => setPasswordForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                        placeholder="Re-enter new password"
                        className="w-full px-4 py-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all pr-12"
                      />
                      <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-3">
                  <button
                    onClick={handlePasswordChange}
                    disabled={changePassword.isPending || !passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword}
                    className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-60"
                  >
                    {changePassword.isPending ? <Loader2 size={14} className="animate-spin" /> : null}
                    Update Password
                  </button>
                  {passwordSaved && <span className="text-sm text-emerald-600 font-semibold">Password updated!</span>}
                  {passwordError && <span className="text-sm text-red-500 font-semibold">{passwordError}</span>}
                </div>
              </section>

            <section className="pt-8 border-t border-gray-100 dark:border-gray-800">
              <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-6">Organization &amp; Team</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {isAdmin && (
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Organization Name</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={orgName}
                        onChange={(e) => setOrgName(e.target.value)}
                        className="flex-1 px-4 py-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all"
                      />
                      <button
                        onClick={handleOrgSave}
                        disabled={updateOrg.isPending}
                        className="px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all disabled:opacity-60"
                      >
                        {updateOrg.isPending ? <Loader2 size={14} className="animate-spin" /> : 'Save'}
                      </button>
                    </div>
                  </div>
                )}
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Team Name</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      className="flex-1 px-4 py-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-semibold text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all"
                    />
                    <button
                      onClick={handleTeamSave}
                      disabled={updateTeam.isPending}
                      className="px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all disabled:opacity-60"
                    >
                      {updateTeam.isPending ? <Loader2 size={14} className="animate-spin" /> : 'Save'}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <section className="pt-8 border-t border-gray-100 dark:border-gray-800">
              <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-6">Preferences</h2>
              <div className="space-y-4">
                <label className="flex items-center justify-between p-4 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm cursor-pointer group">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 group-hover:bg-indigo-100 transition-colors">
                      <ChevronRight size={20} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-gray-900 dark:text-gray-100">Email Notifications</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Get notified when new leads are assigned.</p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={me?.emailNotifications ?? true}
                    onChange={(e) => handlePreferenceChange('emailNotifications', e.target.checked)}
                    className="w-5 h-5 text-indigo-600 rounded-lg border-gray-200 focus:ring-indigo-500"
                  />
                </label>
                <label className="flex items-center justify-between p-4 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm cursor-pointer group">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600 group-hover:bg-emerald-100 transition-colors">
                      <ChevronRight size={20} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-gray-900 dark:text-gray-100">Daily Summary</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Receive a daily digest of your activities.</p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={me?.dailySummary ?? true}
                    onChange={(e) => handlePreferenceChange('dailySummary', e.target.checked)}
                    className="w-5 h-5 text-indigo-600 rounded-lg border-gray-200 focus:ring-indigo-500"
                  />
                </label>
              </div>
            </section>

            <section className="pt-8 border-t border-gray-100 dark:border-gray-800">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Automation</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">Simplify your workflow with automatic actions.</p>
                </div>
                <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center text-amber-600">
                  <Bot size={20} />
                </div>
              </div>
              <div className="space-y-4">
                <label className="flex items-center justify-between p-4 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm cursor-pointer group hover:border-indigo-200 dark:hover:border-indigo-700 transition-all">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 group-hover:bg-indigo-100 transition-colors">
                      <Layout size={20} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-gray-900 dark:text-gray-100">Automatic Pipeline Entry</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Automatically add new leads to the first stage of the pipeline.</p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.autoAddToPipeline}
                    onChange={(e) => setSettings({ ...settings, autoAddToPipeline: e.target.checked, defaultPipelineId: e.target.checked ? settings.defaultPipelineId : null })}
                    className="w-5 h-5 text-indigo-600 rounded-lg border-gray-200 focus:ring-indigo-500"
                  />
                </label>

                {settings.autoAddToPipeline && pipelines.length > 0 && (
                  <div className="p-4 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-10 h-10 bg-violet-50 rounded-xl flex items-center justify-center text-violet-600">
                        <Target size={20} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-gray-900 dark:text-gray-100">Default Pipeline</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">New leads will be auto-added to the first stage of this pipeline.</p>
                      </div>
                    </div>
                    <Select
                      showSearch
                      filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
                      value={settings.defaultPipelineId || ''}
                      onChange={(val) => setSettings({ ...settings, defaultPipelineId: val || null })}
                      className="w-full"
                      size="large"
                      options={[
                        { value: '', label: 'First pipeline (default)' },
                        ...pipelines.map((p) => ({
                          value: p._id || p.id,
                          label: `${p.name} (${p.stages?.length || 0} stages)`,
                        })),
                      ]}
                    />
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'projects' && (
          <section className="space-y-8">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Projects</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">{projectsTotal} project{projectsTotal !== 1 ? 's' : ''} in your team</p>
              </div>
              {(isAdmin || user?.role === 'MANAGER') && (
                <button
                  onClick={openNewProjectModal}
                  className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                >
                  <Plus size={16} />
                  New Project
                </button>
              )}
            </div>

            {/* Projects List */}
            {projectsLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 size={24} className="animate-spin text-indigo-400" />
              </div>
            ) : projectsTotal === 0 ? (
              <div className="p-12 bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 text-center">
                <FolderKanban size={40} className="mx-auto text-gray-300 dark:text-gray-600 mb-3" />
                <p className="text-sm font-bold text-gray-500 dark:text-gray-400">No projects yet</p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Create your first project to organize your team&apos;s work.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {projects.map((project) => {
                  const projectId = project._id || project.id;
                  return (
                    <div key={projectId} className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden hover:border-indigo-200 dark:hover:border-indigo-700 transition-all">
                      <div className="p-6">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 mb-2">
                              <h3 className="text-base font-bold text-gray-900 dark:text-gray-100 truncate">{project.name}</h3>
                              <span className={cn("text-[10px] font-black px-2.5 py-1 rounded-lg uppercase tracking-wider shrink-0", statusColors[project.status] || statusColors.ACTIVE)}>
                                {project.status === 'ON_HOLD' ? 'On Hold' : project.status?.charAt(0) + project.status?.slice(1).toLowerCase()}
                              </span>
                              <span className={cn("text-[10px] font-black px-2.5 py-1 rounded-lg uppercase tracking-wider shrink-0", priorityColors[project.priority] || priorityColors.MEDIUM)}>
                                {project.priority}
                              </span>
                            </div>
                            {project.description && (
                              <p className="text-sm text-gray-500 dark:text-gray-400 mb-3 line-clamp-2">{project.description}</p>
                            )}
                            <div className="flex items-center gap-6 text-xs text-gray-400 dark:text-gray-500">
                              {project.startDate && (
                                <div className="flex items-center gap-1.5">
                                  <Calendar size={12} />
                                  <span>{new Date(project.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                                  {project.endDate && (
                                    <span> — {new Date(project.endDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                                  )}
                                </div>
                              )}
                              <div className="flex items-center gap-1.5">
                                <Users size={12} />
                                <span>{(project.members || []).length} member{(project.members || []).length !== 1 ? 's' : ''}</span>
                              </div>
                            </div>
                          </div>
                          {(isAdmin || user?.role === 'MANAGER') && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={() => openEditProjectModal(project)}
                                className="p-2 text-gray-300 dark:text-gray-600 hover:text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg transition-all"
                                title="Edit project"
                              >
                                <Edit3 size={16} />
                              </button>
                              <button
                                onClick={() => handleDeleteProject(projectId)}
                                disabled={deleteProject.isPending}
                                className="p-2 text-gray-300 dark:text-gray-600 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all disabled:opacity-50"
                                title="Delete project"
                              >
                                {deleteProject.isPending ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Members Avatars */}
                        {(project.members || []).length > 0 && (
                          <div className="flex items-center gap-2 mt-4 pt-4 border-t border-gray-50 dark:border-gray-800">
                            <span className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mr-1">Team</span>
                            <div className="flex -space-x-2">
                              {(project.members || []).slice(0, 8).map((member, idx) => {
                                const initials = `${member.firstName?.[0] || ''}${member.lastName?.[0] || ''}`.toUpperCase() || '?';
                                return (
                                  <div
                                    key={member.userId || idx}
                                    title={member.firstName ? `${member.firstName} ${member.lastName}` : 'Member'}
                                    className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 flex items-center justify-center text-[10px] font-black border-2 border-white dark:border-gray-900"
                                  >
                                    {initials}
                                  </div>
                                );
                              })}
                              {(project.members || []).length > 8 && (
                                <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 flex items-center justify-center text-[10px] font-black border-2 border-white dark:border-gray-900">
                                  +{(project.members || []).length - 8}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Projects Pagination */}
            {!projectsLoading && projectsTotal > PROJECTS_PAGE_SIZE && (
              <div className="flex justify-center">
                <Pagination
                  current={projectsPage}
                  pageSize={PROJECTS_PAGE_SIZE}
                  total={projectsTotal}
                  onChange={(page) => setProjectsPage(page)}
                  showSizeChanger={false}
                  showTotal={(total, range) => `${range[0]}–${range[1]} of ${total} projects`}
                />
              </div>
            )}

            {/* Add/Edit Project Modal */}
            <AnimatePresence>
              {showProjectModal && (
                <>
                  <motion.div
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    onClick={() => setShowProjectModal(false)}
                    className="fixed inset-0 bg-black/30 backdrop-blur-[2px] z-[200]"
                  />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="fixed inset-0 z-[210] flex items-center justify-center p-4"
                  >
                    <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                      {/* Modal Header */}
                      <div className="flex items-center justify-between px-6 pt-6 pb-4">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">{editingProject ? 'Edit Project' : 'New Project'}</h3>
                        <button onClick={() => setShowProjectModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
                          <X size={18} />
                        </button>
                      </div>

                      <div className="px-6 pb-6 space-y-4">
                        {projectError && (
                          <p className="text-xs font-bold text-red-500 bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-lg">{projectError}</p>
                        )}

                        {/* Name */}
                        <div>
                          <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Project Name</label>
                          <input
                            autoFocus
                            type="text"
                            placeholder="e.g. Enterprise Q2 Campaign"
                            value={projectForm.name}
                            maxLength={100}
                            onChange={e => setProjectForm(f => ({ ...f, name: e.target.value }))}
                            className="w-full px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 transition-all"
                          />
                        </div>

                        {/* Description */}
                        <div>
                          <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Description</label>
                          <textarea
                            placeholder="Brief description of the project..."
                            value={projectForm.description}
                            maxLength={500}
                            rows={3}
                            onChange={e => setProjectForm(f => ({ ...f, description: e.target.value }))}
                            className="w-full px-3 py-2.5 border border-gray-200 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 transition-all resize-none"
                          />
                        </div>

                        {/* Status & Priority */}
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Status</label>
                            <Select
                              showSearch
                              filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
                              value={projectForm.status}
                              onChange={(val) => setProjectForm(f => ({ ...f, status: val }))}
                              className="w-full"
                              size="large"
                              options={[
                                { value: 'ACTIVE', label: 'Active' },
                                { value: 'ON_HOLD', label: 'On Hold' },
                                { value: 'COMPLETED', label: 'Completed' },
                                { value: 'ARCHIVED', label: 'Archived' },
                              ]}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Priority</label>
                            <Select
                              showSearch
                              filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
                              value={projectForm.priority}
                              onChange={(val) => setProjectForm(f => ({ ...f, priority: val }))}
                              className="w-full"
                              size="large"
                              options={[
                                { value: 'HIGH', label: 'High' },
                                { value: 'MEDIUM', label: 'Medium' },
                                { value: 'LOW', label: 'Low' },
                              ]}
                            />
                          </div>
                        </div>

                        {/* Start & End Date */}
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Start Date</label>
                            <DatePicker
                              value={projectForm.startDate ? dayjs(projectForm.startDate) : null}
                              onChange={(date) => setProjectForm(f => ({ ...f, startDate: date ? date.format('YYYY-MM-DD') : '', endDate: f.endDate && date && dayjs(f.endDate).isBefore(date) ? '' : f.endDate }))}
                              disabledDate={(current) => current && current.isBefore(dayjs().startOf('day'))}
                              format="DD/MM/YYYY"
                              placeholder="Select start date"
                              className="w-full"
                              size="large"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">End Date</label>
                            <DatePicker
                              value={projectForm.endDate ? dayjs(projectForm.endDate) : null}
                              onChange={(date) => setProjectForm(f => ({ ...f, endDate: date ? date.format('YYYY-MM-DD') : '' }))}
                              disabledDate={(current) => current && current.isBefore(projectForm.startDate ? dayjs(projectForm.startDate) : dayjs().startOf('day'))}
                              format="DD/MM/YYYY"
                              placeholder="Select end date"
                              className="w-full"
                              size="large"
                            />
                          </div>
                        </div>

                        {/* Members Multi-Select */}
                        <div>
                          <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">Assign Members</label>
                          <Select
                            showSearch
                            filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
                            mode="multiple"
                            value={projectForm.memberIds}
                            onChange={(val) => setProjectForm(f => ({ ...f, memberIds: val }))}
                            placeholder="Select team members..."
                            className="w-full"
                            size="large"
                            options={allOrgMembers.map(m => ({
                              value: m.id || m._id,
                              label: cleanName(m.firstName, m.lastName),
                            }))}
                          />
                        </div>

                        {/* Actions */}
                        <div className="flex gap-3 pt-2">
                          <button onClick={() => setShowProjectModal(false)} className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-all">
                            Cancel
                          </button>
                          <button
                            onClick={handleSaveProject}
                            disabled={createProject.isPending || updateProject.isPending}
                            className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                          >
                            {(createProject.isPending || updateProject.isPending) ? <Loader2 size={14} className="animate-spin" /> : <FolderKanban size={14} />}
                            {editingProject ? 'Update Project' : 'Create Project'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </section>
        )}

        {activeTab === 'dashboard' && (
          <section className="space-y-6">
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Dashboard Configuration</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">Customize your dashboard widgets and layout.</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {['Revenue Chart', 'Lead Sources', 'Recent Activities', 'Pipeline Summary'].map((widget) => (
                <div key={widget} className="p-4 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm flex items-center justify-between">
                  <span className="text-sm font-bold text-gray-900 dark:text-gray-100">{widget}</span>
                  <input type="checkbox" defaultChecked className="w-5 h-5 text-indigo-600 rounded-lg border-gray-200 focus:ring-indigo-500" />
                </div>
              ))}
            </div>
          </section>
        )}

        {activeTab === 'followup' && (
          <FollowUpReminderSettings settings={settings} setSettings={setSettings} />
        )}
      </div>
    </div>
  );
};

const FollowUpTriggerButton = ({ followUp, onClick }) => {
  const status = followUp?.status;
  const hasPending = status === 'pending';
  const scheduledLabel = followUp?.scheduledAt
    ? new Date(followUp.scheduledAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : null;

  return (
    <button
      onClick={onClick}
      title={scheduledLabel ? `Follow-up: ${scheduledLabel}` : 'Set follow-up'}
      className={cn(
        'relative p-2 rounded-lg transition-all',
        hasPending
          ? 'text-indigo-600 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-900/30 dark:hover:bg-indigo-900/50'
          : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
      )}
    >
      <Bell size={18} />
      {hasPending && (
        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 ring-2 ring-white dark:ring-gray-900" />
      )}
      {status === 'missed' && (
        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-gray-900" />
      )}
    </button>
  );
};

const formatGap = (mins) => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
};

const GapInput = ({ icon, iconBg, iconColor, label, sublabel, totalMinutes, onChange, max = 1440, defaultMinutes }) => {
  const hours = Math.floor((totalMinutes || 0) / 60);
  const minutes = (totalMinutes || 0) % 60;
  const update = (h, m) => {
    const total = Math.max(0, Math.min(max, h * 60 + m));
    onChange(total);
  };
  return (
    <div className="p-5 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
      <div className="flex items-center gap-3 mb-3">
        <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center', iconBg, iconColor)}>
          {icon}
        </div>
        <div>
          <p className="text-sm font-bold text-gray-900 dark:text-gray-100">{label}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">{sublabel}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">Hours</label>
          <input
            type="number"
            min={0}
            max={Math.floor(max / 60)}
            step={1}
            value={hours}
            onChange={(e) => update(Number(e.target.value) || 0, minutes)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1">Minutes</label>
          <input
            type="number"
            min={0}
            max={59}
            step={1}
            value={minutes}
            onChange={(e) => update(hours, Number(e.target.value) || 0)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
        </div>
      </div>
      {Number.isFinite(defaultMinutes) && (
        <p className="mt-2 text-[11px] text-gray-400 dark:text-gray-500">Default: {formatGap(defaultMinutes)}</p>
      )}
    </div>
  );
};

const FU_DEFAULTS = { enabled: true, beforeGapMinutes: 120, afterGapMinutes: 120, intervalMinutes: 15 };

const FollowUpReminderSettings = ({ settings, setSettings }) => {
  const stored = settings.followUpReminder || {};
  const fu = {
    enabled: stored.enabled ?? FU_DEFAULTS.enabled,
    beforeGapMinutes: Number.isFinite(stored.beforeGapMinutes) ? stored.beforeGapMinutes : FU_DEFAULTS.beforeGapMinutes,
    afterGapMinutes: Number.isFinite(stored.afterGapMinutes) ? stored.afterGapMinutes : FU_DEFAULTS.afterGapMinutes,
    intervalMinutes: Number.isFinite(stored.intervalMinutes) ? stored.intervalMinutes : FU_DEFAULTS.intervalMinutes,
  };
  const save = (patch) => {
    setSettings({
      ...settings,
      followUpReminder: { ...fu, ...patch },
    });
  };

  return (
    <section className="space-y-8">
      <div>
        <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Follow-up Reminders</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Configure when and how often lead owners are reminded of upcoming follow-ups.
        </p>
      </div>

      <label className="flex items-center justify-between p-4 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm cursor-pointer group hover:border-indigo-200 dark:hover:border-indigo-700 transition-all">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 group-hover:bg-indigo-100 transition-colors">
            <Bell size={20} />
          </div>
          <div>
            <p className="text-sm font-bold text-gray-900 dark:text-gray-100">Enable Follow-up Reminders</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Show pop-up reminders to lead owners around the scheduled follow-up time.</p>
          </div>
        </div>
        <input
          type="checkbox"
          checked={!!fu.enabled}
          onChange={(e) => save({ enabled: e.target.checked })}
          className="w-5 h-5 text-indigo-600 rounded-lg border-gray-200 focus:ring-indigo-500"
        />
      </label>

      <div className={cn('grid grid-cols-1 md:grid-cols-3 gap-4 transition-opacity', !fu.enabled && 'opacity-50 pointer-events-none')}>
        <GapInput
          icon={<Clock size={20} />}
          iconBg="bg-violet-50"
          iconColor="text-violet-600"
          label="Before Gap"
          sublabel="Time before follow-up"
          totalMinutes={fu.beforeGapMinutes}
          onChange={(v) => save({ beforeGapMinutes: v })}
          defaultMinutes={FU_DEFAULTS.beforeGapMinutes}
        />

        <GapInput
          icon={<Timer size={20} />}
          iconBg="bg-amber-50"
          iconColor="text-amber-600"
          label="After Gap"
          sublabel="Time after follow-up"
          totalMinutes={fu.afterGapMinutes}
          onChange={(v) => save({ afterGapMinutes: v })}
          defaultMinutes={FU_DEFAULTS.afterGapMinutes}
        />

        <GapInput
          icon={<ActivityIcon size={20} />}
          iconBg="bg-emerald-50"
          iconColor="text-emerald-600"
          label="Reminder Interval"
          sublabel="Time between pop-ups"
          totalMinutes={fu.intervalMinutes}
          onChange={(v) => save({ intervalMinutes: Math.max(1, v) })}
          max={240}
          defaultMinutes={FU_DEFAULTS.intervalMinutes}
        />
      </div>

      <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800/50 text-xs text-indigo-700 dark:text-indigo-300">
        Reminders fire every <strong>{formatGap(fu.intervalMinutes)}</strong> from <strong>{formatGap(fu.beforeGapMinutes)} before</strong> to <strong>{formatGap(fu.afterGapMinutes)} after</strong> the scheduled follow-up. If no action is taken, the follow-up is marked <strong>missed</strong> and admins are notified.
      </div>
    </section>
  );
};
