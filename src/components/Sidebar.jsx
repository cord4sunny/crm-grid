'use client';

import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  GitBranch,
  Sparkles,
  Inbox,
  Calendar,
  Settings,
  Sun,
  Moon,
  LogOut,
  Building2,
  ChevronDown,
  Check,
  Plus,
  Loader2
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useCreateTeam } from '@/hooks/useTeams';
import toast from 'react-hot-toast';

export const Sidebar = ({
  currentView,
  onViewChange,
  organization,
  activeTeamId,
  onTeamChange,
  user,
  onLogout,
  theme,
  onThemeToggle,
}) => {
  const [isTeamSwitcherOpen, setIsTeamSwitcherOpen] = useState(false);
  const [isCreatingTeam, setIsCreatingTeam] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const createTeam = useCreateTeam();

  const isAdmin = user?.role === 'ADMIN' || user?.teams?.find(t => t.id === activeTeamId)?.role === 'ADMIN';

  const activeTeam = organization.teams.find(t => t.id === activeTeamId);

  const userInitials = user
    ? [user.firstName, user.lastName].filter(p => p && p.trim() !== '-').map(p => p[0]).join('').toUpperCase() || '?'
    : '?';
  const userName = user ? [user.firstName, user.lastName].filter(p => p && p.trim() !== '-').join(' ').trim() || 'User' : 'User';
  const userEmail = user?.email || '';

  const handleCreateTeam = () => {
    if (!newTeamName.trim()) return;
    createTeam.mutate({ name: newTeamName.trim() }, {
      onSuccess: (team) => {
        setIsCreatingTeam(false);
        setNewTeamName('');
        onTeamChange(team._id || team.id);
        setIsTeamSwitcherOpen(false);
        toast.success('Team created');
      },
    });
  };

  const navItems = [
    { id: 'dashboard', label: 'My Dashboard', icon: LayoutDashboard },
    { id: 'leads', label: 'Leads', icon: Users },
    { id: 'pipeline', label: 'Pipeline', icon: GitBranch },
    { id: 'onboarding', label: 'Onboarding', icon: Sparkles },
    { id: 'inbox', label: 'Inbox', icon: Inbox },
    { id: 'activities', label: 'Activities', icon: Calendar },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 flex flex-col h-screen sticky top-0">
      {/* Organization & Team Switcher */}
      <div className="p-4 border-b border-gray-100 dark:border-gray-800">
        <div className="relative">
          <div className="w-full flex items-center gap-3 p-2 rounded-xl">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shrink-0 shadow-lg shadow-indigo-100 dark:shadow-indigo-900/40">
              <Building2 size={20} />
            </div>
            <div className="flex-1 text-left min-w-0">
              <p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest leading-none mb-1">{organization.name}</p>
              <p className="text-sm font-bold text-gray-900 dark:text-gray-100 truncate uppercase tracking-tight">{activeTeam?.name || 'Select Team'}</p>
            </div>
          </div>

          {isAdmin && isTeamSwitcherOpen && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl shadow-xl z-50 py-2 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
              <p className="px-4 py-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Select Team</p>
              {organization.teams.map((team) => (
                <button
                  key={team.id}
                  onClick={() => {
                    onTeamChange(team.id);
                    setIsTeamSwitcherOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-4 py-2.5 text-sm font-bold hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors group"
                >
                  <span className={cn(
                    "transition-colors",
                    activeTeamId === team.id ? "text-indigo-600 dark:text-indigo-400" : "text-gray-600 dark:text-gray-300 group-hover:text-gray-900 dark:group-hover:text-gray-100"
                  )}>
                    {team.name}
                  </span>
                  {activeTeamId === team.id && <Check size={16} className="text-indigo-600 dark:text-indigo-400" />}
                </button>
              ))}
              <div className="mt-2 pt-2 border-t border-gray-100 dark:border-gray-700">
                {isCreatingTeam ? (
                  <div className="px-4 py-2 flex items-center gap-2">
                    <input
                      autoFocus
                      value={newTeamName}
                      onChange={(e) => setNewTeamName(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleCreateTeam()}
                      placeholder="Team name..."
                      className="flex-1 text-sm font-bold border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                    <button
                      onClick={handleCreateTeam}
                      disabled={createTeam.isPending}
                      className="p-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {createTeam.isPending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setIsCreatingTeam(true)}
                    className="w-full text-left px-4 py-2 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors flex items-center gap-2"
                  >
                    <Plus size={14} />
                    Create New Team
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <nav className="flex-1 px-4 space-y-1 mt-4">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => onViewChange(item.id)}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors",
              currentView === item.id
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-200 dark:shadow-indigo-900/40"
                : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100"
            )}
          >
            <item.icon size={20} />
            {item.label}
          </button>
        ))}
      </nav>

      <div className="p-4 border-t border-gray-100 dark:border-gray-800 space-y-1">
        {/* User row */}
        <div className="flex items-center gap-3 px-4 py-2">
          <div className="w-9 h-9 rounded-full bg-indigo-100 dark:bg-indigo-900/50 flex items-center justify-center text-indigo-700 dark:text-indigo-400 font-bold text-sm shrink-0">
            {userInitials}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">{userName}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{userEmail}</p>
          </div>
          <button
            onClick={onThemeToggle}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            className="text-gray-400 dark:text-gray-500 hover:text-amber-500 dark:hover:text-amber-400 transition-colors"
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
          <button
            onClick={onLogout}
            className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            title="Sign out"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </aside>
  );
};
