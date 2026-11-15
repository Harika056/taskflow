import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import type { AuthResponse, User } from '../api/types';
import { clearTokens, getAccess, setTokens } from '../lib/tokens';

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(!!getAccess());

  const logout = useCallback(() => {
    clearTokens();
    setUser(null);
    qc.clear();
  }, [qc]);

  // Restore the session after a page reload.
  useEffect(() => {
    if (!getAccess()) return;
    api
      .get<User>('/users/me')
      .then((r) => setUser(r.data))
      .catch(() => clearTokens())
      .finally(() => setLoading(false));
  }, []);

  // The API client fires this when a token refresh fails.
  useEffect(() => {
    window.addEventListener('auth:logout', logout);
    return () => window.removeEventListener('auth:logout', logout);
  }, [logout]);

  const accept = (data: AuthResponse) => {
    setTokens(data.accessToken, data.refreshToken);
    setUser(data.user);
  };

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      logout,
      login: async (email, password) => accept((await api.post<AuthResponse>('/auth/login', { email, password })).data),
      register: async (name, email, password) =>
        accept((await api.post<AuthResponse>('/auth/register', { name, email, password })).data),
    }),
    [user, loading, logout],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
