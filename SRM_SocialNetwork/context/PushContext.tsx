import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useUnreadNotificationCount } from '../hooks/useNotifications';
import {
  getPushPermission,
  onNotificationReceived,
  onNotificationTap,
  onPushTokenChange,
  PUSH_SUPPORTED,
  requestPushPermission,
  setAppBadge,
  showWelcomeNotification,
  syncPushRegistration,
  type PushPermission,
} from '../lib/push';
import { queryKeys } from '../lib/queryClient';
import { preferenceStorage } from '../lib/storage';
import { useAuth } from './AuthContext';

interface PushContextValue {
  permission: PushPermission;
  /** The user dismissed the Activity explainer ("Not now"). */
  primerDismissed: boolean;
  dismissPrimer: () => void;
  /** Shows the system dialog (after the explainer) and registers the device if allowed. */
  enable: () => Promise<PushPermission>;
  /** Shows the system dialog only - the caller registers (Settings' master switch). */
  requestPermission: () => Promise<PushPermission>;
  /**
   * Register this device for the signed-in account: no request when nothing changed, unless
   * `notificationsEnabled` is given (then one request that also sets the master switch).
   * Resolves false when it could not register; never throws.
   */
  syncDevice: (notificationsEnabled?: boolean) => Promise<boolean>;
  /** Re-read the permission (after returning from the system settings). */
  refresh: () => Promise<PushPermission>;
}

const PushContext = createContext<PushContextValue | null>(null);

const PRIMER_KEY = 'pushPrimerDismissed';

/**
 * Device-side push lifecycle for a signed-in, registered account: registers the token once per
 * sign-in (no request at all when the device and account are unchanged - lib/push.ts), follows
 * token rotation, refreshes Activity when a push arrives, routes taps (also the tap that launched
 * the app), and keeps the iOS badge equal to unread Activity.
 *
 * Permission is asked when the app opens, if it was never asked: the system dialog straight away.
 * After a refusal it is not asked again from here - the user can turn notifications on later in
 * Settings -> Notifications.
 */
export function PushProvider({ children }: { children: React.ReactNode }) {
  const { status, user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const ready =
    status === 'signedIn' && (user?.profileComplete ?? false) && !(user?.consent?.required ?? false);
  const userId = ready ? (user?.id ?? null) : null;

  const [permission, setPermission] = useState<PushPermission>(PUSH_SUPPORTED ? 'undetermined' : 'unsupported');
  const [primerDismissed, setPrimerDismissed] = useState(true);

  useEffect(() => {
    void preferenceStorage.read(PRIMER_KEY).then((value) => setPrimerDismissed(value === '1'));
  }, []);

  const refresh = useCallback(async () => {
    const next = await getPushPermission();
    setPermission(next);
    return next;
  }, []);

  const dismissPrimer = useCallback(() => {
    setPrimerDismissed(true);
    void preferenceStorage.write(PRIMER_KEY, '1');
  }, []);

  const syncDevice = useCallback(
    (notificationsEnabled?: boolean) =>
      userId
        ? syncPushRegistration(userId, notificationsEnabled === undefined ? {} : { notificationsEnabled })
        : Promise.resolve(false),
    [userId],
  );

  const requestPermission = useCallback(async () => {
    const result = await requestPushPermission();
    setPermission(result);
    return result;
  }, []);

  const enable = useCallback(async () => {
    const result = await requestPermission();
    if (result === 'granted') {
      await syncDevice();
      await showWelcomeNotification(userId);
    }
    return result;
  }, [requestPermission, syncDevice, userId]);

  // App launch: read initial permission state without prompting before login.
  useEffect(() => {
    void (async () => {
      const current = await getPushPermission();
      setPermission(current);
    })();
  }, []);

  // When user is signed in, prompt for notification permission if not yet granted.
  const promptedRef = useRef(false);
  useEffect(() => {
    if (status === 'signedOut') {
      promptedRef.current = false;
      return;
    }
    if (!ready || promptedRef.current) return;
    if (permission === 'granted' || permission === 'blocked' || permission === 'unsupported') return;

    promptedRef.current = true;
    const timer = setTimeout(() => {
      void enable();
    }, 100);
    return () => clearTimeout(timer);
  }, [ready, status, permission, enable]);

  // Coming back to the app: the permission may have changed in the system settings.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  // Sign-in, account switch, or permission just granted: register this device (a no-op when
  // nothing changed since the last registration - lib/push.ts).
  useEffect(() => {
    if (userId && permission === 'granted') void syncPushRegistration(userId);
  }, [userId, permission]);

  // The push service rotated this device's token (events caused by our own fetch are filtered
  // out in lib/push.ts, so this cannot loop).
  useEffect(() => {
    if (!userId) return;
    return onPushTokenChange((deviceToken) => void syncPushRegistration(userId, { deviceToken }));
  }, [userId]);

  // A push arrived while the app is open: Activity / chats may have changed.
  useEffect(() => {
    if (!ready) return;
    return onNotificationReceived(() => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.allNotifications });
    });
  }, [ready, queryClient]);

  // Taps, including the one that launched the app from a quit state.
  const handledLaunch = useRef(false);
  useEffect(() => {
    if (!ready) return;
    const includeLaunch = !handledLaunch.current;
    handledLaunch.current = true;
    return onNotificationTap((href) => router.push(href), includeLaunch);
  }, [ready, router]);

  // iOS badge (and supporting Android launchers) = unread Activity rows.
  const unread = useUnreadNotificationCount({ enabled: ready });
  useEffect(() => {
    if (status === 'signedOut') void setAppBadge(0);
    else if (ready && typeof unread.data === 'number') void setAppBadge(unread.data);
  }, [ready, status, unread.data]);

  const value = useMemo(
    () => ({ permission, primerDismissed, dismissPrimer, enable, requestPermission, syncDevice, refresh }),
    [permission, primerDismissed, dismissPrimer, enable, requestPermission, syncDevice, refresh],
  );

  return <PushContext.Provider value={value}>{children}</PushContext.Provider>;
}

export function usePush(): PushContextValue {
  const context = useContext(PushContext);
  if (!context) throw new Error('usePush must be used inside a PushProvider');
  return context;
}
