import Constants from 'expo-constants';
import { Platform } from 'react-native';

const DEFAULT_API_PORT = 4000;

/**
 * Expo tells us the machine Metro is being served from (e.g. "192.168.1.7:8081").
 * Reusing that host is what makes the API reachable from Expo Go on a real phone,
 * where "localhost" would resolve to the phone itself.
 */
function inferDevHost(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants.expoGoConfig as { debuggerHost?: string } | undefined)?.debuggerHost ??
    null;

  if (!hostUri) return null;
  const host = hostUri.split(':')[0];
  return host && host.length > 0 ? host : null;
}

function resolveBaseUrl(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL;
  if (explicit) return explicit.replace(/\/+$/, '');

  const host = inferDevHost();
  if (host && host !== 'localhost' && host !== '127.0.0.1') {
    return `http://${host}:${DEFAULT_API_PORT}`;
  }

  // Android emulators reach the host machine through 10.0.2.2, never localhost.
  if (Platform.OS === 'android') return `http://10.0.2.2:${DEFAULT_API_PORT}`;

  return `http://localhost:${DEFAULT_API_PORT}`;
}

export const API_BASE_URL = resolveBaseUrl();
export const API_PREFIX = process.env.EXPO_PUBLIC_API_PREFIX ?? '/api/v1';
export const API_URL = `${API_BASE_URL}${API_PREFIX}`;

/** How often live screens re-poll the API. */
export const LIVE_REFRESH_INTERVAL_MS = 30_000;

/** The chat socket lives on the API server itself, e.g. ws://192.168.1.7:4000/api/v1/realtime. */
export const REALTIME_URL = `${API_BASE_URL.replace(/^http/, 'ws')}${API_PREFIX}/realtime`;
