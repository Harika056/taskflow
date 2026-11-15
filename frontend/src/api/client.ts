import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type { AuthResponse } from './types';
import { clearTokens, getAccess, getRefresh, setTokens } from '../lib/tokens';

export const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const token = getAccess();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

type Retryable = InternalAxiosRequestConfig & { _retried?: boolean };

// All requests that hit an expired token while a refresh is in flight wait for that one refresh.
let refreshing: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  const refreshToken = getRefresh();
  if (!refreshToken) throw new Error('no refresh token');
  const { data } = await axios.post<AuthResponse>('/api/auth/refresh', { refreshToken });
  setTokens(data.accessToken, data.refreshToken);
  return data.accessToken;
}

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as Retryable | undefined;
    const isAuthCall = original?.url?.startsWith('/auth/');
    if (error.response?.status === 401 && original && !original._retried && !isAuthCall) {
      original._retried = true;
      try {
        refreshing ??= refreshAccessToken().finally(() => {
          refreshing = null;
        });
        const access = await refreshing;
        original.headers.Authorization = `Bearer ${access}`;
        return api(original);
      } catch {
        clearTokens();
        window.dispatchEvent(new Event('auth:logout'));
      }
    }
    return Promise.reject(error);
  },
);

/** Pulls a readable message out of an API error. */
export function errorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string; fields?: Record<string, string> } | undefined;
    if (data?.fields) return Object.values(data.fields).join(', ');
    if (data?.message) return data.message;
    if (err.response?.status === 403) return 'You do not have permission to do that.';
  }
  return 'Something went wrong. Please try again.';
}
