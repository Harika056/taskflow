import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Where the Spring Boot API lives.
 *
 * 1. EXPO_PUBLIC_API_URL wins when set (use it for a deployed backend, e.g. https://taskflow-api.onrender.com).
 * 2. Otherwise, in development, reuse the IP of the computer running `expo start`, so a real phone on the
 *    same Wi-Fi reaches the backend on that computer's port 8080 with no configuration.
 * 3. Fallbacks: the Android emulator sees the host machine as 10.0.2.2; web and iOS simulator use localhost.
 */
function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/+$/, '');

  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (host && Platform.OS !== 'web') return `http://${host}:8080`;

  if (Platform.OS === 'android') return 'http://10.0.2.2:8080';
  return 'http://localhost:8080';
}

export const API_URL = resolveApiUrl();
