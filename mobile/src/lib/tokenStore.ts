import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Tokens are kept in the device keychain (iOS) / keystore-backed storage (Android) via expo-secure-store,
// not in plain AsyncStorage. Web has no secure store, so the web build falls back to localStorage.
// An in-memory copy lets the API client attach the token synchronously on every request.

const ACCESS = 'taskflow.access';
const REFRESH = 'taskflow.refresh';

let access: string | null = null;
let refresh: string | null = null;

const isWeb = Platform.OS === 'web';

async function read(key: string): Promise<string | null> {
  if (isWeb) return globalThis.localStorage?.getItem(key) ?? null;
  return SecureStore.getItemAsync(key);
}

async function write(key: string, value: string | null): Promise<void> {
  if (isWeb) {
    if (value === null) globalThis.localStorage?.removeItem(key);
    else globalThis.localStorage?.setItem(key, value);
    return;
  }
  if (value === null) await SecureStore.deleteItemAsync(key);
  else await SecureStore.setItemAsync(key, value);
}

export const tokenStore = {
  /** Loads saved tokens into memory. Call once at startup. */
  async load(): Promise<void> {
    [access, refresh] = await Promise.all([read(ACCESS), read(REFRESH)]);
  },
  getAccess: () => access,
  getRefresh: () => refresh,
  async set(nextAccess: string, nextRefresh: string): Promise<void> {
    access = nextAccess;
    refresh = nextRefresh;
    await Promise.all([write(ACCESS, nextAccess), write(REFRESH, nextRefresh)]);
  },
  async clear(): Promise<void> {
    access = null;
    refresh = null;
    await Promise.all([write(ACCESS, null), write(REFRESH, null)]);
  },
};
