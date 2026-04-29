'use client';

import React, { useMemo, useState } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar, Legend
} from 'recharts';
import { DollarSign, Users, Calendar, TrendingUp, Target, Briefcase, CheckCircle, Clock, ChevronRight, ChevronLeft, Loader2, Mail, MailCheck, MailX, Send, Download } from 'lucide-react';
import { StatCard } from './StatCard';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useDashboard } from '@/hooks/useDashboard';
import { useActivities } from '@/hooks/useActivities';
import { useTeamEmailStats, exportEmailStats } from '@/hooks/useTeamEmailStats';
import { Select, DatePicker } from 'antd';
import dayjs from 'dayjs';

// Fallback data for when DB is empty
const FALLBACK_PIPELINE = [
  { name: 'Lead', value: 0 },
  { name: 'Contacted', value: 0 },
  { name: 'Proposal', value: 0 },
  { name: 'Negotiation', value: 0 },
  { name: 'Closed', value: 0 },
];

const FALLBACK_REVENUE = [
  { month: 'Oct', value: 0 },
  { month: 'Nov', value: 0 },
  { month: 'Dec', value: 0 },
  { month: 'Jan', value: 0 },
  { month: 'Feb', value: 0 },
  { month: 'Mar', value: 0 },
];

const FALLBACK_SOURCES = [
  { name: 'Direct', value: 0, color: '#6366f1' },
  { name: 'Social', value: 0, color: '#10b981' },
  { name: 'Email', value: 0, color: '#f59e0b' },
  { name: 'Ads', value: 0, color: '#ef4444' },
];

const ACTIVITY_COLORS = ['indigo', 'emerald', 'blue', 'amber', 'rose', 'cyan'];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1
    }
  }
};

const itemVariants = {
  hidden: { y: 20, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1
  }
};

function formatValue(value) {
  if (!value && value !== 0) return '0';
  if (value >= 1000000) return `$${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `$${(value / 1000).toFixed(1)}K`;
  return `$${value.toLocaleString()}`;
}

function timeAgo(dateStr) {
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

function activityDescription(activity) {
  const type = activity.type;
  const target = activity.lead?.title || activity.metadata?.leadTitle || '';
  switch (type) {
    case 'LEAD_CREATED': return { action: 'added a new lead', target };
    case 'LEAD_UPDATED': return { action: 'updated lead', target };
    case 'LEAD_DELETED': return { action: 'deleted lead', target };
    case 'PIPELINE_MOVE': return {
      action: 'moved a deal',
      target: '',
      isPipelineMove: true,
      leadName: activity.lead?.title || activity.metadata?.leadTitle || '',
      fromStage: activity.metadata?.fromStageName || '',
      toStage: activity.metadata?.toStageName || '',
      pipelineName: activity.metadata?.pipelineName || '',
    };
    case 'EMAIL_SENT': return { action: 'sent an email to', target };
    case 'EMAIL_RECEIVED': return { action: 'received an email from', target };
    case 'CALL_LOGGED': return { action: 'logged a call with', target };
    case 'NOTE_ADDED': return { action: 'added a note to', target };
    case 'STAGE_CHANGED': return { action: 'changed stage for', target };
    default: return { action: activity.description || '', target: '' };
  }
}

export const Dashboard = ({ teamId, teamName, projectId, isAdmin }) => {
  const { data: dashboard, isLoading: isDashboardLoading } = useDashboard(teamId, projectId);
  const { data: activitiesData, isLoading: isActivitiesLoading } = useActivities(teamId, { projectId });
  const [emailStatsPage, setEmailStatsPage] = useState(1);
  const [emailStatsDateRange, setEmailStatsDateRange] = useState(null);
  const emailStatsFrom = emailStatsDateRange?.[0]?.format('YYYY-MM-DD') || null;
  const emailStatsTo = emailStatsDateRange?.[1]?.format('YYYY-MM-DD') || null;
  const { data: emailStatsData, isLoading: isEmailStatsLoading } = useTeamEmailStats(
    isAdmin ? teamId : null,
    { page: emailStatsPage, limit: 5, from: emailStatsFrom, to: emailStatsTo }
  );
  const emailStats = emailStatsData?.members || [];
  const emailStatsPagination = emailStatsData?.pagination || {};

  const recentActivities = useMemo(() => {
    if (!activitiesData?.pages) return [];
    return activitiesData.pages.flatMap(p => p.activities).slice(0, 4);
  }, [activitiesData]);

  const rawChanges = dashboard?.changes || {};
  // Normalize changes: could be strings like '+12%' or objects like {value: 12, direction: 'up'}
  const normalizeChange = (c) => {
    if (!c) return { text: '+0%', trend: 'up' };
    if (typeof c === 'string') return { text: c, trend: c.startsWith('-') ? 'down' : 'up' };
    if (typeof c === 'object') return { text: `${c.direction === 'down' ? '-' : '+'}${c.value}%`, trend: c.direction || 'up' };
    return { text: '+0%', trend: 'up' };
  };
  const changes = {
    totalLeads: normalizeChange(rawChanges.totalLeads),
    activeDeals: normalizeChange(rawChanges.activeDeals),
    pipelineValue: normalizeChange(rawChanges.pipelineValue),
    wonDeals: normalizeChange(rawChanges.wonDeals),
  };
  const pipelineData = dashboard?.pipelineStages?.length > 0 ? dashboard.pipelineStages : FALLBACK_PIPELINE;
  const revenueTrend = dashboard?.revenueByMonth?.length > 0 ? dashboard.revenueByMonth : FALLBACK_REVENUE;
  const leadSources = dashboard?.leadSources?.length > 0 ? dashboard.leadSources : FALLBACK_SOURCES;

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="p-8 space-y-8 max-w-[1600px] mx-auto"
    >
      <div className="flex items-end justify-between">
        <motion.div variants={itemVariants}>
          <h1 className="text-5xl font-extrabold text-gray-900 dark:text-gray-100 tracking-tight">Dashboard</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-3 font-semibold flex items-center gap-2">
            CRM Overview {teamName && <span className="text-indigo-600">({teamName})</span>} <span className="w-1.5 h-1.5 rounded-full bg-gray-300"></span> March 2026
          </p>
        </motion.div>
      </div>

      <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          label="TOTAL LEADS"
          value={isDashboardLoading ? '...' : (dashboard?.totalLeads ?? 0).toLocaleString()}
          change={changes.totalLeads.text}
          trend={changes.totalLeads.trend}
          subtitle="vs last month"
          icon={Users}
          iconBg="bg-indigo-50"
          iconColor="text-indigo-600"
        />
        <StatCard
          label="ACTIVE DEALS"
          value={isDashboardLoading ? '...' : (dashboard?.activeDeals ?? 0).toLocaleString()}
          change={changes.activeDeals.text}
          trend={changes.activeDeals.trend}
          subtitle="in progress"
          icon={Target}
          iconBg="bg-emerald-50"
          iconColor="text-emerald-600"
        />
        <StatCard
          label="PIPELINE VALUE"
          value={isDashboardLoading ? '...' : formatValue(dashboard?.pipelineValue ?? 0)}
          change={changes.pipelineValue.text}
          trend={changes.pipelineValue.trend}
          subtitle="weighted forecast"
          icon={Briefcase}
          iconBg="bg-blue-50"
          iconColor="text-blue-600"
        />
        <StatCard
          label="WON DEALS"
          value={isDashboardLoading ? '...' : (dashboard?.wonDeals ?? 0).toLocaleString()}
          change={changes.wonDeals.text}
          trend={changes.wonDeals.trend}
          subtitle="this month"
          icon={CheckCircle}
          iconBg="bg-rose-50"
          iconColor="text-rose-600"
        />
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <motion.div variants={itemVariants} className="lg:col-span-2 bg-white dark:bg-gray-900 p-8 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-10">
            <div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100">Revenue Trend</h3>
              <p className="text-[10px] font-extrabold text-gray-400 dark:text-gray-500 uppercase mt-1.5 tracking-widest">MONTHLY REVENUE GROWTH</p>
            </div>
            <Select
              showSearch
              filterOption={(input, option) => (option?.label ?? "").toLowerCase().includes(input.toLowerCase())}
              defaultValue="last6months"
              size="middle"
              options={[
                { value: 'last6months', label: 'Last 6 Months' },
                { value: 'last3months', label: 'Last 3 Months' },
                { value: 'last12months', label: 'Last 12 Months' },
              ]}
            />
          </div>
          <div className="h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueTrend}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#94A3B8', fontSize: 11, fontWeight: 600 }}
                  dy={15}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#94A3B8', fontSize: 11, fontWeight: 600 }}
                  tickFormatter={(value) => `$${value/1000}K`}
                  dx={-10}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: 'none',
                    boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)',
                    padding: '12px 16px'
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#6366f1"
                  strokeWidth={4}
                  fillOpacity={1}
                  fill="url(#colorRevenue)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div variants={itemVariants} className="bg-white dark:bg-gray-900 p-8 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-10">
            <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100">Lead Sources</h3>
            <p className="text-[10px] font-extrabold text-gray-400 dark:text-gray-500 uppercase tracking-widest">DISTRIBUTION</p>
          </div>
          <div className="h-[400px] w-full flex flex-col items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={leadSources}
                  cx="50%"
                  cy="50%"
                  innerRadius={80}
                  outerRadius={110}
                  paddingAngle={8}
                  dataKey="value"
                  animationDuration={1500}
                >
                  {leadSources.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                />
                <Legend
                  layout="horizontal"
                  verticalAlign="bottom"
                  align="center"
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ paddingTop: '20px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Pipeline Summary */}
        <motion.div variants={itemVariants} className="bg-white dark:bg-gray-900 p-8 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md transition-shadow">
          <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-8">Pipeline Summary</h3>
          <div className="h-[350px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pipelineData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#F1F5F9" />
                <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: '#94A3B8', fontSize: 11, fontWeight: 600 }} allowDecimals={false} />
                <YAxis
                  dataKey="name"
                  type="category"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 12, fontWeight: 700 }}
                  width={120}
                />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                />
                <Bar
                  dataKey="value"
                  fill="#6366F1"
                  radius={[0, 6, 6, 0]}
                  barSize={30}
                  label={{ position: 'right', fill: '#64748B', fontSize: 12, fontWeight: 700 }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Recent Activity */}
        <motion.div variants={itemVariants} className="bg-white dark:bg-gray-900 p-8 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md transition-shadow">
          <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-8">Recent Activity</h3>
          <div className="space-y-6">
            {isActivitiesLoading && (
              <div className="flex items-center justify-center py-8">
                <Loader2 size={24} className="animate-spin text-indigo-400" />
              </div>
            )}
            {!isActivitiesLoading && recentActivities.length === 0 && (
              <div className="text-center py-8 text-gray-400 dark:text-gray-500 text-sm font-bold">
                No activity yet. Start by adding leads or moving deals.
              </div>
            )}
            {!isActivitiesLoading && recentActivities.map((activity, i) => {
              const userName = activity.user
                ? [activity.user.firstName, activity.user.lastName].filter(p => p && p.trim() !== '-').join(' ').trim()
                : 'Unknown User';
              const initials = userName.split(' ').filter(Boolean).map(n => n[0] || '').join('');
              const color = ACTIVITY_COLORS[i % ACTIVITY_COLORS.length];
              const desc = activityDescription(activity);

              return (
                <div key={activity._id || i} className="flex items-start gap-4 p-4 rounded-2xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors cursor-pointer group">
                  <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white font-bold text-sm shadow-sm", `bg-${color}-500`)}>
                    {initials}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                      <span className="font-bold text-gray-900 dark:text-gray-100">{userName}</span>{' '}
                      {desc.isPipelineMove ? (
                        <>
                          {desc.action}{' '}
                          {desc.leadName && <><span className="font-bold text-gray-900 dark:text-gray-100">{desc.leadName}</span>{' '}</>}
                          {desc.fromStage && <>from <span className="font-bold text-gray-900 dark:text-gray-100">{desc.fromStage}</span>{' '}</>}
                          {desc.toStage && <>to <span className="font-bold text-gray-900 dark:text-gray-100">{desc.toStage}</span></>}
                          {desc.pipelineName && (
                            <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700">
                              {desc.pipelineName}
                            </span>
                          )}
                        </>
                      ) : (
                        <>{desc.action} <span className="font-bold text-gray-900 dark:text-gray-100">{desc.target}</span></>
                      )}
                    </p>
                    <div className="flex items-center gap-2 mt-2 text-xs text-gray-400 dark:text-gray-500 font-bold">
                      <Clock size={12} />
                      {timeAgo(activity.createdAt)}
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-gray-300 dark:text-gray-600 group-hover:text-indigo-600 transition-colors self-center" />
                </div>
              );
            })}
          </div>
        </motion.div>
      </div>

      {/* Team Email Overview — Admin only */}
      {isAdmin && <motion.div variants={itemVariants} className="bg-white dark:bg-gray-900 p-8 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100">Team Email Overview</h3>
            <p className="text-[10px] font-extrabold text-gray-400 dark:text-gray-500 uppercase mt-1.5 tracking-widest">MEMBER-WISE GMAIL STATUS & SENT EMAILS</p>
          </div>
          <div className="flex items-center gap-3">
            <DatePicker.RangePicker
              size="middle"
              value={emailStatsDateRange}
              onChange={(dates) => {
                setEmailStatsDateRange(dates);
                setEmailStatsPage(1);
              }}
              allowClear
              placeholder={['From', 'To']}
              format="DD MMM YYYY"
            />
            <button
              onClick={() => exportEmailStats(teamId, { from: emailStatsFrom, to: emailStatsTo })}
              className="h-10 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-600 text-xs font-bold flex items-center gap-2 transition-colors"
            >
              <Download size={14} />
              Export
            </button>
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center">
              <Mail className="w-6 h-6 text-indigo-600" />
            </div>
          </div>
        </div>

        {isEmailStatsLoading && (
          <div className="flex items-center justify-center py-12">
            <Loader2 size={24} className="animate-spin text-indigo-400" />
          </div>
        )}

        {!isEmailStatsLoading && emailStats.length === 0 && (
          <div className="text-center py-12 text-gray-400 dark:text-gray-500 text-sm font-bold">
            No team members found.
          </div>
        )}

        {!isEmailStatsLoading && emailStats.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-800">
                  <th className="text-left py-3 px-4 text-[10px] font-extrabold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Member</th>
                  <th className="text-left py-3 px-4 text-[10px] font-extrabold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Role</th>
                  <th className="text-left py-3 px-4 text-[10px] font-extrabold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Gmail Status</th>
                  <th className="text-left py-3 px-4 text-[10px] font-extrabold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Connected Email</th>
                  <th className="text-right py-3 px-4 text-[10px] font-extrabold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Emails Sent</th>
                </tr>
              </thead>
              <tbody>
                {emailStats.map((member, i) => {
                  const userName = member.user
                    ? [member.user.firstName, member.user.lastName].filter(p => p && p.trim() !== '-').join(' ').trim()
                    : 'Unknown User';
                  const initials = userName.split(' ').filter(Boolean).map(n => n[0] || '').join('').toUpperCase();

                  return (
                    <tr key={member.userId || i} className="border-b border-gray-50 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          {member.user?.avatarUrl ? (
                            <img src={member.user.avatarUrl} alt={userName} className="w-9 h-9 rounded-xl object-cover" />
                          ) : (
                            <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center text-indigo-600 dark:text-indigo-400 text-xs font-bold">
                              {initials}
                            </div>
                          )}
                          <div>
                            <p className="text-sm font-bold text-gray-900 dark:text-gray-100">{userName}</p>
                            <p className="text-xs text-gray-400 dark:text-gray-500">{member.user?.email || ''}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <span className={cn(
                          "text-xs font-bold px-2.5 py-1 rounded-lg",
                          member.role === 'ADMIN' ? "bg-indigo-50 text-indigo-600" :
                          member.role === 'MANAGER' ? "bg-blue-50 text-blue-600" :
                          "bg-gray-50 text-gray-600"
                        )}>
                          {member.role}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        {member.gmailConnected ? (
                          <div className="flex items-center gap-2">
                            <MailCheck size={16} className="text-emerald-500" />
                            <span className="text-xs font-bold text-emerald-600">Connected</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <MailX size={16} className="text-gray-400" />
                            <span className="text-xs font-bold text-gray-400">Not Connected</span>
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        {member.gmailConnected ? (
                          <span className="text-sm text-gray-700 dark:text-gray-300 font-medium">{member.connectedEmail}</span>
                        ) : (
                          <span className="text-sm text-gray-300 dark:text-gray-600">—</span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right">
                        {member.gmailConnected ? (
                          <div className="flex items-center justify-end gap-2">
                            <Send size={14} className="text-indigo-500" />
                            <span className="text-lg font-black text-gray-900 dark:text-gray-100">{member.sentEmailCount}</span>
                          </div>
                        ) : (
                          <span className="text-sm text-gray-300 dark:text-gray-600">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!isEmailStatsLoading && emailStatsPagination.totalPages > 1 && (
          <div className="flex items-center justify-between mt-6 pt-6 border-t border-gray-100 dark:border-gray-800">
            <p className="text-xs font-bold text-gray-400 dark:text-gray-500">
              Showing {((emailStatsPagination.page - 1) * emailStatsPagination.limit) + 1}–{Math.min(emailStatsPagination.page * emailStatsPagination.limit, emailStatsPagination.totalMembers)} of {emailStatsPagination.totalMembers} members
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setEmailStatsPage((p) => Math.max(1, p - 1))}
                disabled={emailStatsPagination.page <= 1}
                className="w-8 h-8 rounded-lg flex items-center justify-center border border-gray-200 dark:border-gray-700 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft size={16} />
              </button>
              {Array.from({ length: emailStatsPagination.totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  onClick={() => setEmailStatsPage(p)}
                  className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold transition-colors",
                    p === emailStatsPagination.page
                      ? "bg-indigo-600 text-white"
                      : "border border-gray-200 dark:border-gray-700 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800"
                  )}
                >
                  {p}
                </button>
              ))}
              <button
                onClick={() => setEmailStatsPage((p) => Math.min(emailStatsPagination.totalPages, p + 1))}
                disabled={emailStatsPagination.page >= emailStatsPagination.totalPages}
                className="w-8 h-8 rounded-lg flex items-center justify-center border border-gray-200 dark:border-gray-700 text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </motion.div>}
    </motion.div>
  );
};
