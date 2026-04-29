'use client';

import { useState, useEffect, useCallback, useRef, createContext, useContext } from 'react';
import { apiFetch, setAccessToken, getAccessToken, refreshAccessToken } from '@/lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const initRef = useRef(false);

  // Auto-restore session on mount — runs once
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;

    (async () => {
      try {
        // Skip if another component already hydrated the session
        if (getAccessToken()) {
          const meRes = await apiFetch('/api/users/me');
          if (meRes.ok) {
            const meData = await meRes.json();
            setUser(meData);
            setIsAuthenticated(true);
          } else {
            setIsAuthenticated(false);
          }
          return;
        }

        const refreshed = await refreshAccessToken();
        if (!refreshed) {
          setIsAuthenticated(false);
          return;
        }

        const meRes = await apiFetch('/api/users/me');
        if (meRes.ok) {
          const meData = await meRes.json();
          setUser(meData);
          setIsAuthenticated(true);
        } else {
          setIsAuthenticated(false);
        }
      } catch {
        setIsAuthenticated(false);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const login = useCallback(async (email, password) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.message || 'Login failed');
    }
    const data = await res.json();
    setAccessToken(data.accessToken);
    setUser(data.user);
    setIsAuthenticated(true);
    if (data.user?.isSuperAdmin) {
      data.redirectToSuperAdmin = true;
    }
    return data;
  }, []);

  const register = useCallback(async (firstName, lastName, email, password, orgName) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName, lastName, email, password, orgName }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.message || 'Registration failed');
    }
    return res.json();
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Continue logout even if API call fails
    }
    setAccessToken(null);
    setUser(null);
    setIsAuthenticated(false);
    localStorage.removeItem('superAdminSwitchedOrg');
  }, []);

  const hydrateSession = useCallback(async () => {
    try {
      const meRes = await apiFetch('/api/users/me');
      if (!meRes.ok) {
        setIsAuthenticated(false);
        setIsLoading(false);
        return false;
      }
      const meData = await meRes.json();
      setUser(meData);
      setIsAuthenticated(true);
      setIsLoading(false);
      return true;
    } catch {
      setIsAuthenticated(false);
      setIsLoading(false);
      return false;
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const refreshed = await refreshAccessToken();
      if (!refreshed) {
        setIsAuthenticated(false);
        setIsLoading(false);
        return false;
      }

      const meRes = await apiFetch('/api/users/me');
      if (meRes.ok) {
        const meData = await meRes.json();
        setUser(meData);
        setIsAuthenticated(true);
      } else {
        setIsAuthenticated(false);
      }

      setIsLoading(false);
      return true;
    } catch {
      setIsAuthenticated(false);
      setIsLoading(false);
      return false;
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        isAuthenticated,
        isLoading,
        login,
        register,
        logout,
        refreshSession,
        hydrateSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
