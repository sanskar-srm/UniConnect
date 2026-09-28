import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const ACCESS_TOKEN_KEY = 'uniconnect.accessToken';
const REFRESH_TOKEN_KEY = 'uniconnect.refreshToken';

const isWeb = Platform.OS === 'web';

async function setItem(key: string, value: string): Promise<void> {
  if (isWeb) {
    // SecureStore has no web implementation; localStorage keeps Expo web working in dev.
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {
      /* private mode - tokens simply do not persist */
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function getItem(key: string): Promise<string | null> {
  if (isWeb) {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

async function removeItem(key: string): Promise<void> {
  if (isWeb) {
    try {
      globalThis.localStorage?.removeItem(key);
    } catch {
      /* ignore */
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

export const tokenStorage = {
  async save(tokens: StoredTokens): Promise<void> {
    await Promise.all([
      setItem(ACCESS_TOKEN_KEY, tokens.accessToken),
      setItem(REFRESH_TOKEN_KEY, tokens.refreshToken),
    ]);
  },

  async read(): Promise<StoredTokens | null> {
    const [accessToken, refreshToken] = await Promise.all([
      getItem(ACCESS_TOKEN_KEY),
      getItem(REFRESH_TOKEN_KEY),
    ]);
    if (!accessToken || !refreshToken) return null;
    return { accessToken, refreshToken };
  },

  async clear(): Promise<void> {
    await Promise.all([removeItem(ACCESS_TOKEN_KEY), removeItem(REFRESH_TOKEN_KEY)]);
  },
};

/**
 * Small, non-secret UI preferences (the last home tab). Same backing store as the tokens -
 * SecureStore on native, localStorage on web - and every failure just means "no preference".
 */
export const preferenceStorage = {
  async read(key: string): Promise<string | null> {
    try {
      return await getItem(`uniconnect.pref.${key}`);
    } catch {
      return null;
    }
  },

  async write(key: string, value: string): Promise<void> {
    try {
      await setItem(`uniconnect.pref.${key}`, value);
    } catch {
      /* not persisted - harmless */
    }
  },
};
