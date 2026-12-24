'use client';

import * as React from 'react';
import type { AuthUser } from '@invoicelite/shared';
import { authApi, setSessionExpiredHandler } from '@/lib/api-client';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (payload: { email: string; password: string }) => Promise<AuthUser>;
  register: (payload: { name: string; email: string; password: string }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  const refreshUser = React.useCallback(async () => {
    try {
      const response = await authApi.getMe();
      setUser(response.user);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    setSessionExpiredHandler(() => {
      setUser(null);
    });
    void refreshUser();
    return () => setSessionExpiredHandler(null);
  }, [refreshUser]);

  const login = React.useCallback(async (payload: { email: string; password: string }) => {
    const response = await authApi.login(payload);
    setUser(response.user);
    return response.user;
  }, []);

  const register = React.useCallback(
    async (payload: { name: string; email: string; password: string }) => {
      const response = await authApi.register(payload);
      setUser(response.user);
      return response.user;
    },
    [],
  );

  const logout = React.useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const logoutAll = React.useCallback(async () => {
    try {
      await authApi.logoutAll();
    } finally {
      setUser(null);
    }
  }, []);

  const value = React.useMemo(
    () => ({ user, isLoading, login, register, logout, logoutAll, refreshUser }),
    [user, isLoading, login, register, logout, logoutAll, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
