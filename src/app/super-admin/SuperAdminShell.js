'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Building2,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Shield,
  Loader2,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/hooks/useTheme';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, href: '/super-admin' },
  { id: 'organizations', label: 'Organizations', icon: Building2, href: '/super-admin/organizations' },
];

export default function SuperAdminShell({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, isLoading, refreshSession, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isLoading, isAuthenticated, router]);

  useEffect(() => {
    if (!isLoading && isAuthenticated && user && !user.isSuperAdmin) {
      router.push('/dashboard');
    }
  }, [isLoading, isAuthenticated, user, router]);

  const handleLogout = useCallback(async () => {
    await logout();
    router.push('/login');
  }, [logout, router]);

  if (isLoading || !isAuthenticated || !user?.isSuperAdmin) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-white dark:bg-zinc-950">
        <Loader2 size={32} className="animate-spin text-violet-600" />
      </div>
    );
  }

  const activeItem = pathname === '/super-admin' ? 'dashboard' : 'organizations';

  return (
    <div className="flex min-h-screen bg-gray-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 font-sans">
      {/* Sidebar */}
      <aside
        className="flex flex-col border-r border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 transition-all duration-300 ease-in-out relative sticky top-0 h-screen"
        style={{ width: collapsed ? 68 : 240, minWidth: collapsed ? 68 : 240 }}
      >
        {/* Logo Area */}
        <div
          className="flex items-center gap-3 border-b border-gray-200 dark:border-zinc-800 h-16"
          style={{ padding: collapsed ? '0 16px' : '0 20px' }}
        >
          <div className="flex items-center justify-center rounded-lg flex-shrink-0 w-9 h-9 bg-violet-600">
            <Shield size={18} className="text-white" />
          </div>
          {!collapsed && (
            <div className="overflow-hidden">
              <p className="text-sm font-semibold truncate text-zinc-900 dark:text-zinc-50">Super Admin</p>
              <p className="text-xs truncate text-zinc-400 dark:text-zinc-500">CRM Grid</p>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1" style={{ padding: collapsed ? '12px 8px' : '12px' }}>
          <div className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeItem === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => router.push(item.href)}
                  className={`flex items-center gap-3 w-full rounded-lg transition-all duration-150 text-[13px] ${
                    isActive
                      ? 'bg-violet-50 dark:bg-violet-500/10 text-violet-700 dark:text-violet-400 font-medium'
                      : 'text-zinc-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-900 font-normal'
                  }`}
                  style={{
                    padding: collapsed ? '10px 0' : '10px 12px',
                    justifyContent: collapsed ? 'center' : 'flex-start',
                  }}
                >
                  <Icon size={18} />
                  {!collapsed && <span>{item.label}</span>}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Collapse Toggle */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="absolute flex items-center justify-center rounded-full border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors z-10"
          style={{ top: 76, right: -12, width: 24, height: 24 }}
        >
          {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
        </button>

        {/* Bottom Section */}
        <div className="border-t border-gray-200 dark:border-zinc-800" style={{ padding: collapsed ? '12px 8px' : '12px 16px' }}>
          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="flex items-center gap-2 w-full rounded-lg transition-colors text-zinc-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-900 text-[13px] mb-2"
            style={{
              padding: collapsed ? '8px 0' : '8px 12px',
              justifyContent: collapsed ? 'center' : 'flex-start',
            }}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            {!collapsed && <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>}
          </button>

          {/* User Info */}
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center rounded-full flex-shrink-0 text-xs font-semibold w-8 h-8 bg-gray-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">
              {user.firstName?.[0]}{user.lastName?.[0]}
            </div>
            {!collapsed && (
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium truncate text-zinc-900 dark:text-zinc-50">
                  {user.firstName} {user.lastName}
                </p>
                <p className="text-xs truncate text-zinc-400 dark:text-zinc-500">{user.email}</p>
              </div>
            )}
          </div>

          {/* Logout */}
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 w-full rounded-lg transition-colors mt-2 text-zinc-500 dark:text-zinc-400 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 dark:hover:text-red-400 text-[13px]"
            style={{
              padding: collapsed ? '8px 0' : '8px 12px',
              justifyContent: collapsed ? 'center' : 'flex-start',
            }}
          >
            <LogOut size={16} />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto min-w-0 h-screen">
        {children}
      </main>
    </div>
  );
}
