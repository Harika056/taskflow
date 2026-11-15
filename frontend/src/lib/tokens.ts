// Tokens live in localStorage so a page refresh keeps the session. The trade-off is that
// any XSS bug could read them; an httpOnly refresh cookie would be the hardened alternative.
const ACCESS = 'taskflow.access';
const REFRESH = 'taskflow.refresh';

export const getAccess = () => localStorage.getItem(ACCESS);
export const getRefresh = () => localStorage.getItem(REFRESH);

export function setTokens(access: string, refresh: string) {
  localStorage.setItem(ACCESS, access);
  localStorage.setItem(REFRESH, refresh);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS);
  localStorage.removeItem(REFRESH);
}
