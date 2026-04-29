'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useTheme } from '@/hooks/useTheme';
import { Sidebar } from '@/components/Sidebar';
import { Header } from '@/components/Header';
import { Dashboard } from '@/components/Dashboard';
import { Leads, PipelineView, Activities, Settings } from '@/components/Views';
import { Onboarding } from '@/components/Onboarding';
import { Inbox } from '@/components/Inbox';
import { useAuth } from '@/hooks/useAuth';
import { useTeams } from '@/hooks/useTeams';
import { useOrg } from '@/hooks/useOrg';
import { useProjects } from '@/hooks/useProjects';
import { Loader2 } from 'lucide-react';
import { SuperAdminBanner } from '@/components/SuperAdminBanner';
import { OnboardingWizard } from '@/components/OnboardingWizard';
import { NoProjectsOverlay } from '@/components/NoProjectsOverlay';
import ReminderOverlay from '@/components/follow-up/ReminderOverlay';

export default function HomePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading: authLoading, refreshSession, logout } = useAuth();
  const [activeTeamId, setActiveTeamId] = useState(null);
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [projectSwitching, setProjectSwitching] = useState(false);
  const switchTimerRef = useRef(null);
  const { theme, toggleTheme } = useTheme();

  // Read initial view from URL hash or query param
  const getViewFromURL = () => {
    if (typeof window === 'undefined') return 'dashboard';
    // Check query param first (OAuth callback)
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    if (viewParam) return viewParam;
    // Check hash
    const hash = window.location.hash.replace('#', '');
    if (hash) return hash;
    return 'dashboard';
  };

  const [currentView, setCurrentView] = useState(getViewFromURL);
  const [openLeadId, setOpenLeadId] = useState(null);

  // Sync view → URL hash
  const handleViewChange = (view) => {
    setCurrentView(view);
    window.history.replaceState({}, '', view === 'dashboard' ? '/dashboard' : `/dashboard#${view}`);
  };

  // Handle URL view query param (OAuth callback) + clean up
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('view')) {
      window.history.replaceState({}, '', currentView === 'dashboard' ? '/dashboard' : `/dashboard#${currentView}`);
    }
  }, []);

  // Listen for browser back/forward
  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace('#', '');
      setCurrentView(hash || 'dashboard');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Redirect to login if auth check is done and not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [authLoading, isAuthenticated, router]);

  // Fetch teams and org (only when authenticated)
  const { data: teams = [], isLoading: teamsLoading } = useTeams();
  const { data: orgData, isLoading: orgLoading } = useOrg();

  const orgName = orgData?.name || 'My Organization';

  // Set active team when teams load
  useEffect(() => {
    if (teams.length > 0 && !activeTeamId) {
      setActiveTeamId(teams[0]._id || teams[0].id);
    }
  }, [teams, activeTeamId]);

  // Fetch projects for active team
  const { data: allProjects = [], isLoading: projectsLoading } = useProjects(activeTeamId);

  // Admins see all projects; members only see projects they're assigned to
  const isAdmin = user?.role === 'ADMIN' || user?.teams?.find(t => (t._id || t.id) === activeTeamId)?.role === 'ADMIN';
  const projects = isAdmin
    ? allProjects
    : allProjects.filter(p => (p.members || []).some(m => m.userId?.toString() === user?.id?.toString()));

  // Auto-select first project when projects load or team changes
  useEffect(() => {
    if (projects.length > 0 && !projects.find(p => (p._id || p.id) === activeProjectId)) {
      setActiveProjectId(projects[0]._id || projects[0].id);
    }
    if (projects.length === 0) {
      setActiveProjectId(null);
    }
  }, [projects, activeProjectId]);

  // Smooth project switch with loader
  const handleProjectChange = useCallback((newProjectId) => {
    if (newProjectId === activeProjectId) return;
    setProjectSwitching(true);
    setActiveProjectId(newProjectId);
    if (switchTimerRef.current) clearTimeout(switchTimerRef.current);
    switchTimerRef.current = setTimeout(() => setProjectSwitching(false), 600);
  }, [activeProjectId]);

  // Handle notification lead click — navigate to leads view and open that lead's sidebar
  const handleNotificationLeadClick = useCallback((leadId) => {
    setOpenLeadId(leadId);
    handleViewChange('leads');
  }, []);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => { if (switchTimerRef.current) clearTimeout(switchTimerRef.current); };
  }, []);

  // Show loading while checking auth
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50 dark:bg-gray-950">
        <Loader2 size={32} className="animate-spin text-indigo-600" />
      </div>
    );
  }

  // Wait for redirect if not authenticated
  if (!isAuthenticated) {
    return null;
  }

  // Show onboarding wizard if org setup is not completed
  if (orgData && orgData.setupCompleted === false) {
    return (
      <OnboardingWizard
        onComplete={async () => {
          // Refresh session to get updated teamIds in token
          await refreshSession();
          // Invalidate all queries so they refetch with new token
          await queryClient.invalidateQueries();
        }}
      />
    );
  }

  // Still loading teams or org — wait for both before rendering dashboard
  if (teamsLoading || orgLoading || !activeTeamId) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50 dark:bg-gray-950">
        <div className="text-center">
          <Loader2 size={32} className="animate-spin text-indigo-600 mx-auto mb-4" />
          <p className="text-sm text-gray-500 font-medium">Loading workspace...</p>
        </div>
      </div>
    );
  }

  const activeTeam = teams.find(t => (t._id || t.id) === activeTeamId) || teams[0];

  // Build organization object for sidebar
  const organization = {
    name: orgName,
    teams: teams.map(t => ({
      id: t._id || t.id,
      name: t.name,
    })),
  };

  const renderView = () => {
    switch (currentView) {
      case 'dashboard':
        return <Dashboard teamId={activeTeamId} teamName={activeTeam?.name} projectId={activeProjectId} isAdmin={isAdmin} />;
      case 'leads':
        return <Leads teamId={activeTeamId} projectId={activeProjectId} openLeadId={openLeadId} onOpenLeadConsumed={() => setOpenLeadId(null)} />;
      case 'pipeline':
        return <PipelineView teamId={activeTeamId} projectId={activeProjectId} />;
      case 'onboarding':
        return <Onboarding teamId={activeTeamId} projectId={activeProjectId} />;
      case 'inbox':
        return <Inbox teamId={activeTeamId} />;
      case 'activities':
        return <Activities teamId={activeTeamId} projectId={activeProjectId} />;
      case 'settings':
        return <Settings teamId={activeTeamId} />;
      default:
        return <Dashboard teamId={activeTeamId} teamName={activeTeam?.name} projectId={activeProjectId} isAdmin={isAdmin} />;
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-gray-50 dark:bg-gray-950 font-sans text-gray-900 dark:text-gray-100">
      <SuperAdminBanner />
      <div className="flex flex-1 min-h-0">
      <Sidebar
        currentView={currentView}
        onViewChange={handleViewChange}
        organization={organization}
        activeTeamId={activeTeamId}
        onTeamChange={setActiveTeamId}
        user={user}
        onLogout={logout}
        theme={theme}
        onThemeToggle={toggleTheme}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          user={user}
          projects={projects}
          activeProjectId={activeProjectId}
          onProjectChange={handleProjectChange}
          teamId={activeTeamId}
          onNotificationLeadClick={handleNotificationLeadClick}
        />

        <div className="relative flex-1 flex flex-col min-h-0">
          {/* No projects overlay for non-admin members */}
          {!isAdmin && !projectsLoading && projects.length === 0 && activeTeamId && (
            <NoProjectsOverlay teamId={activeTeamId} onLogout={logout} />
          )}

          {/* Project switch loader overlay */}
          <div
            className={`absolute inset-0 z-40 flex items-center justify-center bg-white/60 dark:bg-gray-950/60 backdrop-blur-sm transition-all duration-300 ${
              projectSwitching ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
          >
            <div className="flex flex-col items-center gap-3">
              <Loader2 size={28} className="animate-spin text-indigo-600" />
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Switching project...</p>
            </div>
          </div>

          {currentView === 'onboarding' || currentView === 'inbox' || currentView === 'pipeline' ? (
            <main className="flex-1 overflow-hidden">
              {renderView()}
            </main>
          ) : (
            <main className="flex-1 overflow-y-auto flex flex-col">
              <div className="flex-1">{renderView()}</div>

              <footer className="p-8 text-center text-sm text-gray-400 border-t border-gray-100 dark:border-gray-800">
                © 2026 CRM Grid. All rights reserved.
              </footer>
            </main>
          )}
        </div>
      </div>
      </div>
      <ReminderOverlay teamId={activeTeamId} />
    </div>
  );
}
