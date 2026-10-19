import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ApiError, api, setSessionExpiredHandler } from '../lib/api';
import { queryClient } from '../lib/queryClient';
import { resetWelcomeNotification, showWelcomeNotification, unregisterPush } from '../lib/push';
import { tokenStorage } from '../lib/storage';
import type { AuthSession, ConsentInput, CurrentUser, OtpRequestResult } from '../types';

type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

interface AuthContextValue {
  status: AuthStatus;
  user: CurrentUser | null;
  /** Set when the session ended on its own (expired/revoked) rather than by signing out. */
  sessionExpired: boolean;
  requestOtp: (input: { email: string; fullName?: string }) => Promise<OtpRequestResult>;
  /** `consent`: the Terms / Privacy box ticked on the sign-in screen (recorded by the server). */
  verifyOtp: (email: string, code: string, consent?: ConsentInput) => Promise<CurrentUser>;
  signInWithGoogle: (idToken: string, consent?: ConsentInput) => Promise<CurrentUser>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  /** Adopt the user object returned by a profile save, without another round trip. */
  applyUser: (user: CurrentUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const clearSession = useCallback(async (expired: boolean) => {
    await tokenStorage.clear();
    queryClient.clear();
    if (!mounted.current) return;
    setUser(null);
    setSessionExpired(expired);
    setStatus('signedOut');
  }, []);

  // The API client cannot import React state, so it calls back here when a refresh fails.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      void clearSession(true);
    });
    return () => setSessionExpiredHandler(null);
  }, [clearSession]);

  // Restore a session on cold start.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const stored = await tokenStorage.read();
      if (!stored) {
        if (!cancelled) setStatus('signedOut');
        return;
      }

      try {
        const me = await api.me();
        if (cancelled) return;
        setUser(me);
        setStatus('signedIn');
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiError && error.isNetworkError) {
          // Offline at launch: keep the stored tokens, just start signed out for now.
          setStatus('signedOut');
          return;
        }
        await clearSession(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  const adoptSession = useCallback(async (session: AuthSession): Promise<CurrentUser> => {
    await tokenStorage.save({
      accessToken: session.tokens.accessToken,
      refreshToken: session.tokens.refreshToken,
    });
    queryClient.clear();
    setUser(session.user);
    setSessionExpired(false);
    setStatus('signedIn');
    // Re-arm, then show - in that order. Both are unawaited, so firing them side by side let the
    // read in showWelcomeNotification race the write in resetWelcomeNotification.
    void resetWelcomeNotification(session.user.id).then(() => showWelcomeNotification(session.user.id));
    return session.user;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      sessionExpired,

      requestOtp: (input) => api.requestOtp(input),

      verifyOtp: async (email, code, consent) => adoptSession(await api.verifyOtp(email, code, consent)),

      signInWithGoogle: async (idToken, consent) => adoptSession(await api.loginWithGoogle(idToken, consent)),

      signOut: async () => {
        const stored = await tokenStorage.read();
        if (stored) {
          // While the session is still valid: this device stops getting the account's pushes.
          await unregisterPush();
          // Best effort: even if the network call fails, the local session must end.
          try {
            await api.logout(stored.refreshToken);
          } catch {
            /* ignore */
          }
        }
        await clearSession(false);
      },

      applyUser: (next) => {
        if (mounted.current) setUser(next);
      },

      refreshUser: async () => {
        try {
          const me = await api.me();
          if (mounted.current) setUser(me);
        } catch {
          /* the 401 path already handles a dead session */
        }
      },
    }),
    [status, user, sessionExpired, adoptSession, clearSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside an AuthProvider');
  return context;
}
