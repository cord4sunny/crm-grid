'use client';

import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, FolderKanban, Check } from 'lucide-react';
import NotificationBell from '@/components/NotificationBell';

export const Header = ({ user, projects = [], activeProjectId, onProjectChange, teamId, onNotificationLeadClick }) => {
  const userName = user ? [user.firstName, user.lastName].filter(p => p && p.trim() !== '-').join(' ').trim() || 'User' : 'User';
  const userEmail = user?.email || '';
  const userInitials = user
    ? [user.firstName, user.lastName].filter(p => p && p.trim() !== '-').map(p => p[0]).join('').toUpperCase() || '?'
    : '?';

  const isAdmin = user?.role === 'ADMIN' || user?.teams?.find(t => t.id === teamId)?.role === 'ADMIN';

  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const activeProject = projects.find(p => (p._id || p.id) === activeProjectId);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setProjectDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const statusDot = {
    ACTIVE: 'bg-emerald-500',
    ON_HOLD: 'bg-amber-500',
    COMPLETED: 'bg-indigo-500',
    ARCHIVED: 'bg-gray-400',
  };

  return (
    <header className="h-16 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between px-8 sticky top-0 z-50">
      {/* Left side — Project Switcher */}
      <div className="flex items-center gap-3">
        {projects.length === 1 && (
          <div className="flex items-center gap-2.5 px-3 py-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center">
              <FolderKanban size={16} className="text-indigo-600 dark:text-indigo-400" />
            </div>
            <div className="text-left">
              <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider leading-none mb-0.5">Project</p>
              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 leading-none">
                {activeProject?.name || projects[0].name}
              </p>
            </div>
          </div>
        )}
        {projects.length > 1 && (
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setProjectDropdownOpen(!projectDropdownOpen)}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors border border-transparent hover:border-gray-200 dark:hover:border-gray-700"
            >
              <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center">
                <FolderKanban size={16} className="text-indigo-600 dark:text-indigo-400" />
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider leading-none mb-0.5">Project</p>
                <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 leading-none">
                  {activeProject?.name || 'Select Project'}
                </p>
              </div>
              <ChevronDown size={16} className={`text-gray-400 dark:text-gray-500 transition-transform ${projectDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Dropdown */}
            {projectDropdownOpen && (
              <div className="absolute top-full left-0 mt-2 w-72 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
                  <p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Switch Project</p>
                </div>
                <div className="max-h-64 overflow-y-auto py-1">
                  {projects.map((project) => {
                    const id = project._id || project.id;
                    const isActive = id === activeProjectId;
                    return (
                      <button
                        key={id}
                        onClick={() => {
                          onProjectChange(id);
                          setProjectDropdownOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                          isActive
                            ? 'bg-indigo-50 dark:bg-indigo-900/20'
                            : 'hover:bg-gray-50 dark:hover:bg-gray-800'
                        }`}
                      >
                        <div className={`w-2 h-2 rounded-full shrink-0 ${statusDot[project.status] || statusDot.ACTIVE}`} />
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-semibold truncate ${
                            isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-900 dark:text-gray-100'
                          }`}>
                            {project.name}
                          </p>
                          <p className="text-[10px] text-gray-400 dark:text-gray-500 font-medium">
                            {(project.members || []).length} member{(project.members || []).length !== 1 ? 's' : ''}
                            {project.priority && ` · ${project.priority}`}
                          </p>
                        </div>
                        {isActive && <Check size={16} className="text-indigo-600 dark:text-indigo-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right side — Icons & User */}
      <div className="flex items-center gap-4">
        {isAdmin && <NotificationBell onLeadClick={onNotificationLeadClick} />}
        <div className="h-8 w-px bg-gray-200 dark:bg-gray-700 mx-2"></div>
        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{userName}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">{userEmail}</p>
          </div>
          <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white text-xs font-bold">
            {userInitials}
          </div>
        </div>
      </div>
    </header>
  );
};
