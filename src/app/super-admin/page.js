'use client';

import { useState, useEffect } from 'react';
import { Building2, Users, TrendingUp, UserPlus, ArrowUpRight, Calendar } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useTheme } from '@/hooks/useTheme';

function StatCardSkeleton() {
  return (
    <div className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 animate-pulse p-6">
      <div className="rounded w-20 h-3 bg-gray-200 dark:bg-zinc-800" />
      <div className="rounded w-30 h-8 bg-gray-200 dark:bg-zinc-800 mt-3" />
      <div className="rounded w-15 h-2.5 bg-gray-200 dark:bg-zinc-800 mt-2" />
    </div>
  );
}

function TableRowSkeleton() {
  return (
    <div className="flex items-center gap-4 animate-pulse py-4">
      <div className="rounded-full w-9 h-9 bg-gray-200 dark:bg-zinc-800" />
      <div className="flex-1 space-y-2">
        <div className="rounded w-2/5 h-3 bg-gray-200 dark:bg-zinc-800" />
        <div className="rounded w-1/4 h-2.5 bg-gray-200 dark:bg-zinc-800" />
      </div>
      <div className="rounded w-12 h-3 bg-gray-200 dark:bg-zinc-800" />
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="rounded-lg border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs px-3 py-2 shadow-lg">
        <p className="text-zinc-500 dark:text-zinc-400">{label}</p>
        <p className="font-semibold text-violet-600 dark:text-violet-400">{payload[0].value} organizations</p>
      </div>
    );
  }
  return null;
};

export default function SuperAdminDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { theme } = useTheme();

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await apiFetch('/api/super-admin/stats');
        if (!res.ok) throw new Error('Failed to fetch stats');
        const data = await res.json();
        setStats(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  const isDark = theme === 'dark';
  const gridStroke = isDark ? '#27272A' : '#E4E4E7';
  const tickFill = isDark ? '#71717A' : '#A1A1AA';
  const cursorFill = isDark ? '#27272A40' : '#E4E4E740';

  const statCards = stats
    ? [
        { label: 'Total Organizations', value: stats.totalOrganizations, icon: Building2, color: '#7C3AED', bgLight: 'bg-violet-50', bgDark: 'dark:bg-violet-500/10', textColor: 'text-violet-600 dark:text-violet-400' },
        { label: 'Total Users', value: stats.totalUsers, icon: Users, color: '#3B82F6', bgLight: 'bg-blue-50', bgDark: 'dark:bg-blue-500/10', textColor: 'text-blue-600 dark:text-blue-400' },
        { label: 'New Orgs (This Month)', value: stats.newOrgsThisMonth, icon: TrendingUp, color: '#10B981', bgLight: 'bg-emerald-50', bgDark: 'dark:bg-emerald-500/10', textColor: 'text-emerald-600 dark:text-emerald-400' },
        { label: 'New Users (This Week)', value: stats.newUsersThisWeek, icon: UserPlus, color: '#F59E0B', bgLight: 'bg-amber-50', bgDark: 'dark:bg-amber-500/10', textColor: 'text-amber-600 dark:text-amber-400' },
      ]
    : [];

  return (
    <div className="p-8 pb-12 max-w-screen-xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="font-semibold text-2xl text-zinc-900 dark:text-zinc-50 tracking-tight">
          Dashboard
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-500 mt-1">
          Overview of all organizations and platform activity
        </p>
      </div>

      {/* Error State */}
      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 flex items-center gap-3 px-5 py-4 mb-6">
          <div className="rounded-full w-2 h-2 bg-red-500" />
          <p className="text-[13px] text-red-600 dark:text-red-400">Failed to load dashboard data: {error}</p>
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
          : statCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 transition-all duration-200 hover:border-gray-300 dark:hover:border-zinc-700 hover:-translate-y-px"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[13px] text-zinc-500 dark:text-zinc-400">{card.label}</span>
                    <div className={`flex items-center justify-center rounded-lg w-8 h-8 ${card.bgLight} ${card.bgDark}`}>
                      <Icon size={16} className={card.textColor} />
                    </div>
                  </div>
                  <p className="font-bold text-[28px] text-zinc-900 dark:text-zinc-50 tracking-tight">
                    {card.value?.toLocaleString() || 0}
                  </p>
                </div>
              );
            })}
      </div>

      {/* Charts + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Growth Chart */}
        <div className="lg:col-span-2 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-semibold text-[15px] text-zinc-900 dark:text-zinc-50">Organization Growth</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-500 mt-0.5">New organizations per month</p>
            </div>
            <div className="flex items-center gap-1 rounded-full px-2.5 py-1 bg-gray-100 dark:bg-zinc-800 text-[11px] text-zinc-500 dark:text-zinc-400">
              <Calendar size={12} />
              Last 6 months
            </div>
          </div>
          {loading ? (
            <div className="animate-pulse h-60 bg-gray-100 dark:bg-zinc-800 rounded-lg" />
          ) : stats?.growthData?.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={stats.growthData} barCategoryGap="25%">
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: tickFill, fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: tickFill, fontSize: 12 }} allowDecimals={false} />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: cursorFill }} />
                <Bar dataKey="count" fill="#7C3AED" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex flex-col items-center justify-center h-60">
              <TrendingUp size={32} className="text-zinc-300 dark:text-zinc-700 mb-2" />
              <p className="text-[13px] text-zinc-500 dark:text-zinc-500">No growth data available yet</p>
            </div>
          )}
        </div>

        {/* Recent Organizations */}
        <div className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-semibold text-[15px] text-zinc-900 dark:text-zinc-50">Recent Organizations</h2>
            <a
              href="/super-admin/organizations"
              className="flex items-center gap-1 text-xs text-zinc-400 hover:text-violet-600 dark:hover:text-violet-400 transition-colors"
            >
              View all <ArrowUpRight size={12} />
            </a>
          </div>

          {loading ? (
            <div className="divide-y divide-gray-100 dark:divide-zinc-800">
              {Array.from({ length: 5 }).map((_, i) => (
                <TableRowSkeleton key={i} />
              ))}
            </div>
          ) : stats?.recentOrgs?.length > 0 ? (
            <div>
              {stats.recentOrgs.map((org, idx) => (
                <div
                  key={org.id}
                  className={`flex items-center gap-3 rounded-lg transition-colors px-2 py-3 hover:bg-gray-50 dark:hover:bg-zinc-800/50 ${
                    idx > 0 ? 'border-t border-gray-100 dark:border-zinc-800' : ''
                  }`}
                >
                  <div className="flex items-center justify-center rounded-lg flex-shrink-0 text-xs font-semibold w-9 h-9 bg-violet-50 dark:bg-violet-500/10 text-violet-600 dark:text-violet-400">
                    {org.name?.[0]?.toUpperCase() || 'O'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate text-zinc-900 dark:text-zinc-50">{org.name}</p>
                    <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
                      {org.memberCount} member{org.memberCount !== 1 ? 's' : ''} &middot;{' '}
                      {new Date(org.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12">
              <Building2 size={32} className="text-zinc-300 dark:text-zinc-700 mb-2" />
              <p className="text-[13px] text-zinc-500 dark:text-zinc-500">No organizations yet</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
