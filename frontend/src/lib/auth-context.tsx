'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, clearAuthSession, getStoredUser, setAuthSession, User } from './api';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    role: 'prospective_tenant' | 'owner' | 'broker';
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    try {
      const res = await apiFetch<{ data: { user: User } }>('/auth/me');
      setUser(res.data.user);
      localStorage.setItem('ps_user', JSON.stringify(res.data.user));
    } catch {
      clearAuthSession();
      setUser(null);
    }
  };

  useEffect(() => {
    const stored = getStoredUser();
    if (stored) {
      setUser(stored);
      refreshUser().finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (email: string, password: string) => {
    const res = await apiFetch<{ data: { user: User; accessToken: string; refreshToken: string } }>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify({ email, password }) }
    );
    setAuthSession(res.data.accessToken, res.data.refreshToken, res.data.user);
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (payload: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    role: 'prospective_tenant' | 'owner' | 'broker';
  }) => {
    const res = await apiFetch<{ data: { user: User; accessToken: string; refreshToken: string } }>(
      '/auth/register',
      { method: 'POST', body: JSON.stringify(payload) }
    );
    setAuthSession(res.data.accessToken, res.data.refreshToken, res.data.user);
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async () => {
    try {
      const rt = localStorage.getItem('ps_refresh_token');
      await apiFetch('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken: rt }) });
    } catch {
      // ignore
    }
    clearAuthSession();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
