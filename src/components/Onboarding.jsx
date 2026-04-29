'use client';

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Sparkles, CheckCircle2, Circle, Plus, Trash2, Search, ChevronRight, TrendingUp, Clock, Bot, MoreVertical, Layout, Target, Calendar, User, Loader2, Trophy, Filter, ShieldCheck } from 'lucide-react';
import { Select } from 'antd';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { useQueryClient } from '@tanstack/react-query';
import { useLeads } from '@/hooks/useLeads';
import { apiFetch } from '@/lib/api';
import { usePipelines } from '@/hooks/usePipelines';
import { useOnboardingItems, useCreateItem, useUpdateItem, useDeleteItem, useInitOnboarding } from '@/hooks/useOnboarding';
import { useAuth } from '@/hooks/useAuth';
import { useTeamMembers } from '@/hooks/useTeams';
import toast from 'react-hot-toast';

export const Onboarding = ({ teamId, projectId }) => {
  const { user } = useAuth();
  const [selectedLeadId, setSelectedLeadId] = useState(null);
  const [editingItemId, setEditingItemId] = useState(null);
  const [searchFilter, setSearchFilter] = useState('');
  const [pipelineFilter, setPipelineFilter] = useState('all');
  const [activeTab, setActiveTab] = useState('onboarding'); // 'onboarding' | 'onboarded'

  // Fetch only won leads for team + project (infinite query)
  const { data: leadsData, isLoading: leadsLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useLeads(teamId, { status: 'won' }, projectId);
  const { data: pipelines = [] } = usePipelines(teamId, projectId);
  const { data: teamMembers = [] } = useTeamMembers(teamId);
  const queryClient = useQueryClient();
  const [markingOnboarded, setMarkingOnboarded] = useState(false);

  const isAdmin = user?.role === 'ADMIN' || user?.teams?.find(t => t.id === teamId)?.role === 'ADMIN';

  // Infinite scroll sentinel
  const scrollSentinelRef = useRef(null);
  const observerRef = useRef(null);

  useEffect(() => {
    if (observerRef.current) observerRef.current.disconnect();

    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.1 }
    );

    if (scrollSentinelRef.current) {
      observerRef.current.observe(scrollSentinelRef.current);
    }

    return () => observerRef.current?.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const allWonLeads = useMemo(() => {
    if (!leadsData?.pages) return [];
    return leadsData.pages.flatMap(p => p.leads);
  }, [leadsData]);

  // Split leads into onboarding (not onboarded) and onboarded
  const onboardingLeads = useMemo(() => allWonLeads.filter(l => !l.onboardedAt), [allWonLeads]);
  const onboardedLeads = useMemo(() => allWonLeads.filter(l => l.onboardedAt), [allWonLeads]);

  const currentLeads = activeTab === 'onboarding' ? onboardingLeads : onboardedLeads;

  const filteredLeads = useMemo(() => {
    let leads = currentLeads;

    // Filter by pipeline
    if (pipelineFilter !== 'all') {
      leads = leads.filter(l => l.closedFromPipelineId === pipelineFilter);
    }

    // Filter by search
    if (searchFilter) {
      const q = searchFilter.toLowerCase();
      leads = leads.filter(l => (l.title || '').toLowerCase().includes(q));
    }

    return leads;
  }, [currentLeads, pipelineFilter, searchFilter]);

  const selectedLead = allWonLeads.find(l => (l._id || l.id) === selectedLeadId);

  // Any team member can mark leads as onboarded
  const canMarkOnboarded = !!selectedLead;

  // Fetch onboarding items for selected lead
  const { data: items, isLoading: itemsLoading } = useOnboardingItems(teamId, selectedLeadId);
  const createItem = useCreateItem(teamId, selectedLeadId);
  const updateItem = useUpdateItem(teamId, selectedLeadId);
  const deleteItem = useDeleteItem(teamId, selectedLeadId);
  const initOnboarding = useInitOnboarding(teamId, selectedLeadId);

  // Initialize default checklist when selecting a lead with no items
  useEffect(() => {
    if (selectedLeadId && items && items.length === 0 && !itemsLoading) {
      initOnboarding.mutate();
    }
  }, [selectedLeadId, items, itemsLoading]);

  const handleToggleItem = (itemId) => {
    const item = items?.find(i => (i._id || i.id) === itemId);
    if (!item) return;
    updateItem.mutate({ itemId, data: { completed: !item.completed } }, { onSuccess: () => toast.success(item.completed ? 'Task unchecked' : 'Task completed'), onError: (err) => toast.error(err.message || 'Failed to update task') });
  };

  const handleUpdateItem = (itemId, updates) => {
    updateItem.mutate({ itemId, data: updates }, { onError: (err) => toast.error(err.message || 'Failed to update task') });
  };

  const handleAddItem = () => {
    const day = items ? items.length + 1 : 1;
    createItem.mutate({ text: 'New Onboarding Task', day }, { onSuccess: () => toast.success('Task added'), onError: (err) => toast.error(err.message || 'Failed to add task') });
  };

  const handleRemoveItem = (itemId) => {
    deleteItem.mutate(itemId, { onSuccess: () => toast.success('Task removed'), onError: (err) => toast.error(err.message || 'Failed to remove task') });
  };

  // Optimistically update lead in infinite query cache
  const patchLeadInCache = useCallback((leadId, patch) => {
    queryClient.setQueryData(['leads', teamId, { status: 'won' }], (old) => {
      if (!old?.pages) return old;
      return {
        ...old,
        pages: old.pages.map(page => ({
          ...page,
          leads: page.leads.map(l =>
            (l._id || l.id) === leadId ? { ...l, ...patch } : l
          ),
        })),
      };
    });
  }, [queryClient, teamId]);

  const handleMarkOnboarded = async () => {
    if (!selectedLeadId || markingOnboarded) return;
    const onboardedAt = new Date().toISOString();
    setMarkingOnboarded(true);

    // Optimistically update cache
    patchLeadInCache(selectedLeadId, { onboardedAt });
    isTabSwitchProgrammatic.current = true;
    setActiveTab('onboarded');

    try {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${selectedLeadId}`, {
        method: 'PATCH',
        body: JSON.stringify({ onboardedAt }),
      });
      if (!res.ok) throw new Error('Failed to mark as onboarded');
      toast.success('Marked as successfully onboarded!');
    } catch (err) {
      // Rollback
      patchLeadInCache(selectedLeadId, { onboardedAt: null });
      isTabSwitchProgrammatic.current = true;
      setActiveTab('onboarding');
      toast.error(err.message || 'Failed to mark as onboarded');
    } finally {
      setMarkingOnboarded(false);
    }
  };

  const handleUndoOnboarded = async () => {
    if (!selectedLeadId || markingOnboarded) return;
    const prevOnboardedAt = selectedLead?.onboardedAt;
    setMarkingOnboarded(true);

    // Optimistically update cache
    patchLeadInCache(selectedLeadId, { onboardedAt: null });
    isTabSwitchProgrammatic.current = true;
    setActiveTab('onboarding');

    try {
      const res = await apiFetch(`/api/teams/${teamId}/leads/${selectedLeadId}`, {
        method: 'PATCH',
        body: JSON.stringify({ onboardedAt: null }),
      });
      if (!res.ok) throw new Error('Failed to undo');
      toast.success('Moved back to onboarding');
    } catch (err) {
      // Rollback
      patchLeadInCache(selectedLeadId, { onboardedAt: prevOnboardedAt });
      isTabSwitchProgrammatic.current = true;
      setActiveTab('onboarded');
      toast.error(err.message || 'Failed to undo');
    } finally {
      setMarkingOnboarded(false);
    }
  };

  const completionPercentage = items && items.length > 0
    ? Math.round((items.filter(i => i.completed).length / items.length) * 100)
    : 0;

  // Clear selected lead when switching tabs manually (not programmatic)
  const isTabSwitchProgrammatic = useRef(false);
  useEffect(() => {
    if (isTabSwitchProgrammatic.current) {
      isTabSwitchProgrammatic.current = false;
      return;
    }
    setSelectedLeadId(null);
  }, [activeTab]);

  // Reset selection and filters when project changes
  useEffect(() => {
    setSelectedLeadId(null);
    setPipelineFilter('all');
    setSearchFilter('');
  }, [projectId]);

  return (
    <div className="flex bg-gray-50/50 dark:bg-gray-900" style={{ height: 'calc(100vh - 4rem)' }}>
      {/* Sidebar - Lead List */}
      <div className="w-80 border-r border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 flex flex-col">
        <div className="p-6 border-b border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 space-y-3">
          {/* Tabs */}
          <div className="flex bg-gray-100 dark:bg-gray-800 rounded-xl p-1 gap-1">
            <button
              onClick={() => setActiveTab('onboarding')}
              className={cn(
                "flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                activeTab === 'onboarding'
                  ? "bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm"
                  : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
              )}
            >
              <Trophy size={13} />
              Onboarding
              <span className="ml-1 px-1.5 py-0.5 bg-gray-100 dark:bg-gray-600 rounded text-[10px]">{onboardingLeads.length}</span>
            </button>
            <button
              onClick={() => setActiveTab('onboarded')}
              className={cn(
                "flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                activeTab === 'onboarded'
                  ? "bg-white dark:bg-gray-700 text-emerald-600 dark:text-emerald-400 shadow-sm"
                  : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
              )}
            >
              <ShieldCheck size={13} />
              Onboarded
              <span className="ml-1 px-1.5 py-0.5 bg-gray-100 dark:bg-gray-600 rounded text-[10px]">{onboardedLeads.length}</span>
            </button>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
            <input
              type="text"
              placeholder={activeTab === 'onboarding' ? "Search won leads..." : "Search onboarded leads..."}
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white dark:bg-gray-800 dark:text-gray-100 dark:border-gray-700 dark:placeholder-gray-500 border border-gray-200 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500/10 outline-none font-medium"
            />
          </div>
          {/* Pipeline Filter */}
          <Select
            showSearch
            filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
            value={pipelineFilter}
            onChange={(val) => setPipelineFilter(val)}
            className="w-full"
            size="middle"
            options={[
              { value: 'all', label: 'All Pipelines' },
              ...pipelines.map((p) => ({
                value: p._id || p.id,
                label: p.name,
              })),
            ]}
          />
          <div className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
            {filteredLeads.length} {activeTab === 'onboarding' ? 'won' : 'onboarded'} {filteredLeads.length === 1 ? 'lead' : 'leads'}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {leadsLoading && (
            <div className="flex items-center justify-center py-8">
              <Loader2 size={20} className="animate-spin text-indigo-400" />
            </div>
          )}
          {filteredLeads.map(lead => {
            const leadId = lead._id || lead.id;
            return (
              <button
                key={leadId}
                onClick={() => setSelectedLeadId(leadId)}
                className={cn(
                  "w-full px-6 py-4 flex items-center justify-between border-b border-gray-50 dark:border-gray-800 transition-colors group",
                  selectedLeadId === leadId ? "bg-indigo-50 dark:bg-indigo-900/30" : "hover:bg-gray-50 dark:hover:bg-gray-800"
                )}
              >
                <div className="flex flex-col items-start gap-1 min-w-0">
                  <span className={cn("text-sm font-bold truncate max-w-[180px]", selectedLeadId === leadId ? "text-indigo-700 dark:text-indigo-400" : "text-gray-900 dark:text-gray-100")}>
                    {lead.title}
                  </span>
                  <div className="flex items-center gap-2">
                    {lead.closedFromPipelineName && (
                      <span className="text-[9px] font-bold text-green-600 bg-green-50 px-1.5 py-0.5 rounded truncate max-w-[160px]">
                        {lead.closedFromPipelineName}{lead.closedFromStageName ? ` → ${lead.closedFromStageName}` : ''}
                      </span>
                    )}
                    {activeTab === 'onboarded' && lead.onboardedAt && (
                      <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                        {new Date(lead.onboardedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    )}
                    {activeTab === 'onboarding' && lead.wonAt && (
                      <span className="text-[9px] font-bold text-gray-400 dark:text-gray-500">
                        {new Date(lead.wonAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    )}
                  </div>
                </div>
                <ChevronRight size={14} className={cn("transition-transform", selectedLeadId === leadId ? "text-indigo-600 dark:text-indigo-400 translate-x-1" : "text-gray-300 dark:text-gray-600 group-hover:text-gray-400 dark:group-hover:text-gray-500")} />
              </button>
            );
          })}
          {/* Infinite scroll sentinel */}
          <div ref={scrollSentinelRef} className="h-1" />
          {isFetchingNextPage && (
            <div className="flex items-center justify-center py-4">
              <Loader2 size={16} className="animate-spin text-indigo-400" />
            </div>
          )}
          {!leadsLoading && filteredLeads.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-center px-6">
              <div className="w-12 h-12 bg-gray-100 dark:bg-gray-800 rounded-2xl flex items-center justify-center mb-3">
                {activeTab === 'onboarded' ? <ShieldCheck size={24} className="text-gray-300 dark:text-gray-600" /> : <Trophy size={24} className="text-gray-300 dark:text-gray-600" />}
              </div>
              <p className="text-xs font-bold text-gray-400 dark:text-gray-500">
                {activeTab === 'onboarded' ? 'No onboarded leads yet' : 'No leads in onboarding'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Main Content - Onboarding Dashboard */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {selectedLead ? (
          <div className="p-10 space-y-10">
            {/* Premium Header */}
            <div className="bg-white dark:bg-gray-900 rounded-[2rem] border border-gray-200 dark:border-gray-700 shadow-sm p-8 flex items-center justify-between relative overflow-hidden group">
              <div className="flex items-center gap-6 relative z-10">
                <div className={cn(
                  "w-16 h-16 rounded-[1.25rem] flex items-center justify-center shadow-inner",
                  selectedLead.onboardedAt ? "bg-emerald-50 text-emerald-600" : "bg-indigo-50 text-indigo-600"
                )}>
                  {selectedLead.onboardedAt ? <ShieldCheck size={32} /> : <TrendingUp size={32} />}
                </div>
                <div>
                  <div className="flex items-center gap-3">
                    <h1 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight">{selectedLead.title}</h1>
                    {selectedLead.onboardedAt ? (
                      <span className="px-3 py-1 bg-emerald-50 text-emerald-600 text-[10px] font-black uppercase tracking-widest rounded-full flex items-center gap-1.5 border border-emerald-100">
                        <ShieldCheck size={10} />
                        ONBOARDED
                      </span>
                    ) : (
                      <span className="px-3 py-1 bg-green-50 text-green-600 text-[10px] font-black uppercase tracking-widest rounded-full flex items-center gap-1.5 border border-green-100">
                        <Trophy size={10} />
                        WON
                      </span>
                    )}
                    {selectedLead.closedFromPipelineName && (
                      <span className="px-3 py-1 bg-indigo-50 text-indigo-600 text-[10px] font-black uppercase tracking-widest rounded-full border border-indigo-100">
                        {selectedLead.closedFromPipelineName}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-6 mt-2">
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-6 relative z-10">
                {/* Mark as Onboarded / Undo button */}
                {canMarkOnboarded && (
                  selectedLead.onboardedAt ? (
                    <button
                      onClick={handleUndoOnboarded}
                      disabled={markingOnboarded}
                      className="px-5 py-2.5 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 rounded-xl text-xs font-bold hover:bg-gray-200 dark:hover:bg-gray-700 transition-all disabled:opacity-50 flex items-center gap-2"
                    >
                      {markingOnboarded ? <Loader2 size={14} className="animate-spin" /> : <Trophy size={14} />}
                      Move to Onboarding
                    </button>
                  ) : (
                    <button
                      onClick={handleMarkOnboarded}
                      disabled={markingOnboarded}
                      className="px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 disabled:opacity-50 flex items-center gap-2"
                    >
                      {markingOnboarded ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
                      Mark as Onboarded
                    </button>
                  )
                )}

                <div className="text-right">
                  <div className="text-5xl font-black text-emerald-500 tracking-tight">
                    {completionPercentage}%
                  </div>
                  <p className="text-[11px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.3em] mt-1 mr-1">COMPLETE</p>
                </div>
              </div>

              {/* Background Accent */}
              <div className="absolute top-0 right-0 w-64 h-full bg-gradient-to-l from-emerald-50/30 to-transparent pointer-events-none" />

              {/* Progress Line */}
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-gray-100 dark:bg-gray-800">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${completionPercentage}%` }}
                  className="h-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]"
                />
              </div>
            </div>

            {/* Grid of Tasks */}
            {itemsLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 size={24} className="animate-spin text-indigo-400" />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {items?.map((item) => {
                  const itemId = item._id || item.id;
                  return (
                    <motion.div
                      key={itemId}
                      layout
                      className={cn(
                        "p-6 bg-white dark:bg-gray-900 rounded-3xl border transition-all relative group",
                        item.completed ? "border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/5 shadow-sm" : "border-gray-100 dark:border-gray-800 hover:border-indigo-200 dark:hover:border-indigo-700 hover:shadow-xl hover:shadow-indigo-500/5 shadow-md"
                      )}
                    >
                      <div className="flex flex-col h-full gap-4">
                        <div className="flex items-start justify-between">
                          <button
                            onClick={() => handleToggleItem(itemId)}
                            disabled={updateItem.isPending}
                            className={cn(
                              "w-10 h-10 rounded-2xl flex items-center justify-center transition-all",
                              item.completed
                                ? "bg-emerald-500 text-white shadow-lg shadow-emerald-200"
                                : "bg-gray-50 dark:bg-gray-800 text-gray-300 dark:text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30",
                              updateItem.isPending && "opacity-50 cursor-not-allowed"
                            )}
                          >
                            {updateItem.isPending ? <Loader2 size={24} className="animate-spin" /> : item.completed ? <CheckCircle2 size={24} strokeWidth={2.5} /> : <Circle size={24} strokeWidth={2} />}
                          </button>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleRemoveItem(itemId)}
                              disabled={deleteItem.isPending}
                              className="p-2 text-gray-300 dark:text-gray-600 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-all rounded-lg hover:bg-rose-50 dark:hover:bg-rose-900/20 disabled:opacity-50"
                            >
                              {deleteItem.isPending ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                            </button>
                          </div>
                        </div>

                        <div className="flex-1 space-y-2">
                          {editingItemId === itemId ? (
                            <div
                              className="space-y-3"
                              onBlur={(e) => {
                                if (!e.currentTarget.contains(e.relatedTarget)) {
                                  setEditingItemId(null);
                                }
                              }}
                            >
                              <input
                                autoFocus
                                className="text-base font-bold text-gray-900 dark:text-gray-100 w-full bg-transparent focus:outline-none border-b-2 border-indigo-500 pb-1"
                                defaultValue={item.text}
                                onBlur={(e) => {
                                  handleUpdateItem(itemId, { text: e.target.value });
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    handleUpdateItem(itemId, { text: e.target.value });
                                    setEditingItemId(null);
                                  }
                                }}
                              />
                              <div className="flex items-center gap-2">
                                 <label className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase">Day:</label>
                                 <input
                                    type="number"
                                    min="1"
                                    className="w-12 text-sm font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 dark:border-indigo-700 rounded px-1"
                                    defaultValue={item.day}
                                    onBlur={(e) => handleUpdateItem(itemId, { day: parseInt(e.target.value) || 1 })}
                                 />
                              </div>
                            </div>
                          ) : (
                            <div onClick={() => setEditingItemId(itemId)} className="cursor-text">
                              <h4 className={cn(
                                "text-base font-bold leading-tight",
                                item.completed ? "text-emerald-700/60 dark:text-emerald-400/60 line-through" : "text-gray-900 dark:text-gray-100"
                              )}>
                                {item.text}
                              </h4>
                              <div className="flex items-center gap-2 mt-2">
                                <span className={cn(
                                  "text-[10px] font-black uppercase tracking-widest",
                                  item.completed ? "text-emerald-500" : "text-gray-400 dark:text-gray-500"
                                )}>
                                  DAY {item.day}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}

                {/* Add Task Card */}
                <button
                  onClick={handleAddItem}
                  disabled={createItem.isPending}
                  className="p-6 bg-gray-50/50 dark:bg-gray-800/50 rounded-3xl border border-dashed border-gray-300 dark:border-gray-700 flex flex-col items-center justify-center gap-4 hover:border-indigo-400 dark:hover:border-indigo-600 hover:bg-white dark:hover:bg-gray-800 transition-all group min-h-[160px] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <div className="w-12 h-12 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-700 flex items-center justify-center text-gray-400 dark:text-gray-500 group-hover:text-indigo-600 group-hover:shadow-lg transition-all">
                    {createItem.isPending ? <Loader2 size={24} className="animate-spin" /> : <Plus size={24} />}
                  </div>
                  <span className="text-sm font-bold text-gray-400 dark:text-gray-500 group-hover:text-indigo-600">{createItem.isPending ? 'Adding...' : 'Add New Milestone'}</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-20 text-center space-y-8">
            <div className="w-32 h-32 bg-white dark:bg-gray-900 rounded-[2.5rem] border border-gray-100 dark:border-gray-800 flex items-center justify-center text-green-100 shadow-xl shadow-green-500/5 relative">
              {activeTab === 'onboarded' ? <ShieldCheck size={64} className="text-gray-200" /> : <Trophy size={64} className="text-gray-200" />}
              <div className="absolute -inset-4 bg-green-500/5 rounded-full blur-3xl animate-pulse" />
            </div>
            <div>
              <h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight">
                {activeTab === 'onboarded' ? 'Onboarded Accounts' : 'Onboarding Hub'}
              </h2>
              <p className="text-gray-500 dark:text-gray-400 max-w-sm mx-auto mt-3 font-medium">
                {activeTab === 'onboarded'
                  ? onboardedLeads.length > 0
                    ? 'Select an onboarded lead from the sidebar to view their completed milestones.'
                    : 'No successfully onboarded accounts yet. Mark leads as onboarded once their onboarding is complete.'
                  : allWonLeads.length > 0
                    ? 'Select a won lead from the sidebar to manage their onboarding checklist and track milestones.'
                    : 'No won deals yet. Mark leads as "Won" from the Pipeline view to start their onboarding process.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
