import { useQueryClient } from '@tanstack/react-query';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setSessionExpiredHandler } from '../api/client';
import type { AuthResponse, User } from '../api/types';
import { tokenStore } from '../lib/tokenStore';

interface AuthState {
  user: User | null;
  /** True while saved tokens are being loaded and checked at app start. */
  restoring: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (u: User) => void;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [restoring, setRestoring] = useState(true);

  const logout = useCallback(async () => {
    await tokenStore.clear();
    setUser(null);
    qc.clear();
  }, [qc]);

  // Restore the session from secure storage when the app opens.
  useEffect(() => {
    (async () => {
      try {
        await tokenStore.load();
        if (tokenStore.getAccess()) {
          const { data } = await api.get<User>('/users/me');
          setUser(data);
        }
      } catch {
        await tokenStore.clear();
      } finally {
        setRestoring(false);
      }
    })();
  }, []);

  // The API client calls this when a token refresh fails.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      setUser(null);
      qc.clear();
    });
  }, [qc]);

  const value = useMemo<AuthState>(() => {
    const accept = async (data: AuthResponse) => {
      await tokenStore.set(data.accessToken, data.refreshToken);
      setUser(data.user);
    };
    return {
      user,
      restoring,
      logout,
      setUser,
      login: async (email, password) =>
        accept((await api.post<AuthResponse>('/auth/login', { email: email.trim(), password })).data),
      register: async (name, email, password) =>
        accept((await api.post<AuthResponse>('/auth/register', { name: name.trim(), email: email.trim(), password })).data),
    };
  }, [user, restoring, logout]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
