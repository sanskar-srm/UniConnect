import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import { useUnreadNotificationCount } from '../hooks/useNotifications';
import {
  getPushPermission,
  onNotificationReceived,
  onNotificationTap,
  onPushTokenChange,
  PUSH_SUPPORTED,
  requestPushPermission,
  setAppBadge,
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
 * Permission is asked once, right after sign-in: a short explainer, then the system dialog. Any
 * answer is remembered on the device (PRIMER_KEY) and it is never asked again from here - the
 * user can turn notifications on later in Settings -> Notifications.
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
    if (result === 'granted') await syncDevice();
    return result;
  }, [requestPermission, syncDevice]);

  // Sign-in, launch and account switch: register if allowed (a no-op when nothing changed), or
  // ask once if never asked. Coming back to the app only registers if permission was just
  // granted in the system settings - foregrounding otherwise sends nothing.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    let last: PushPermission | null = null;

    void (async () => {
      const current = await refresh();
      last = current;
      if (cancelled) return;
      if (current === 'granted') {
        await syncPushRegistration(userId);
        return;
      }
      if (current !== 'undetermined' || (await preferenceStorage.read(PRIMER_KEY)) === '1' || cancelled) return;
      dismissPrimer();
      Alert.alert(
        'Turn on notifications?',
        'Get notified about new messages, requests and announcements from your university - even when UniConnect is closed. You can turn this off any time in Settings.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Turn on', onPress: () => void enable() },
        ],
        { cancelable: true },
      );
    })();

    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void refresh().then((current) => {
        if (current === 'granted' && last !== null && last !== 'granted') void syncPushRegistration(userId);
        last = current;
      });
    });
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [userId, refresh, dismissPrimer, enable]);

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
