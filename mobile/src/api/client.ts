import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { API_URL } from '../lib/config';
import { tokenStore } from '../lib/tokenStore';
import type { AuthResponse } from './types';

export const api = axios.create({ baseURL: `${API_URL}/api`, timeout: 20_000 });

api.interceptors.request.use((config) => {
  const token = tokenStore.getAccess();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

type Retryable = InternalAxiosRequestConfig & { _retried?: boolean };

// Called when the session cannot be recovered (refresh token missing, expired or rejected).
let onSessionExpired: () => void = () => {};
export function setSessionExpiredHandler(fn: () => void) {
  onSessionExpired = fn;
}

// Access tokens last 15 minutes. When several requests fail with 401 at once, they all wait for a single
// refresh call instead of each sending their own.
let refreshing: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  const refreshToken = tokenStore.getRefresh();
  if (!refreshToken) throw new Error('no refresh token');
  const { data } = await axios.post<AuthResponse>(`${API_URL}/api/auth/refresh`, { refreshToken });
  await tokenStore.set(data.accessToken, data.refreshToken);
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
        const token = await refreshing;
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      } catch {
        await tokenStore.clear();
        onSessionExpired();
      }
    }
    return Promise.reject(error);
  },
);

/** Turns any API error into one readable sentence for the UI. */
export function errorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    if (!err.response) return `Can't reach the server at ${API_URL}. Check that the backend is running.`;
    const data = err.response.data as { message?: string; fields?: Record<string, string> } | undefined;
    if (data?.fields) return Object.entries(data.fields).map(([k, v]) => `${k}: ${v}`).join('\n');
    if (data?.message) return data.message;
    if (err.response.status === 403) return 'You do not have permission to do that.';
    if (err.response.status === 401) return 'Your session has ended. Please sign in again.';
  }
  return 'Something went wrong. Please try again.';
}
