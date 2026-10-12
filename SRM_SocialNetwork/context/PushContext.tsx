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
  registerForPush,
  requestPushPermission,
  setAppBadge,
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
  /** Re-read the permission (after returning from the system settings). */
  refresh: () => Promise<void>;
}

const PushContext = createContext<PushContextValue | null>(null);

const PRIMER_KEY = 'pushPrimerDismissed';

/**
 * Device-side push lifecycle for a signed-in, registered account: registers the token on launch
 * (when allowed), follows token rotation, refreshes Activity when a push arrives, routes taps
 * (also the tap that launched the app), and keeps the iOS badge equal to unread Activity.
 * It never asks for permission by itself - the explainer on Activity / in Settings does, so the
 * system dialog is not the first thing a new member sees.
 */
export function PushProvider({ children }: { children: React.ReactNode }) {
  const { status, user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const ready =
    status === 'signedIn' && (user?.profileComplete ?? false) && !(user?.consent?.required ?? false);

  const [permission, setPermission] = useState<PushPermission>(PUSH_SUPPORTED ? 'undetermined' : 'unsupported');
  const [primerDismissed, setPrimerDismissed] = useState(true);

  useEffect(() => {
    void preferenceStorage.read(PRIMER_KEY).then((value) => setPrimerDismissed(value === '1'));
  }, []);

  const refresh = useCallback(async () => {
    setPermission(await getPushPermission());
  }, []);

  // Launch, sign-in, and coming back from the system settings.
  useEffect(() => {
    if (!ready) return;
    void (async () => {
      const current = await getPushPermission();
      setPermission(current);
      if (current === 'granted') await registerForPush();
    })();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => subscription.remove();
  }, [ready, refresh, user?.id]);

  // The push service rotated this device's token.
  useEffect(() => {
    if (!ready) return;
    return onPushTokenChange(() => void registerForPush());
  }, [ready]);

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

  const enable = useCallback(async () => {
    const result = await requestPushPermission();
    setPermission(result);
    if (result === 'granted') await registerForPush();
    return result;
  }, []);

  const dismissPrimer = useCallback(() => {
    setPrimerDismissed(true);
    void preferenceStorage.write(PRIMER_KEY, '1');
  }, []);

  const value = useMemo(
    () => ({ permission, primerDismissed, dismissPrimer, enable, refresh }),
    [permission, primerDismissed, dismissPrimer, enable, refresh],
  );

  return <PushContext.Provider value={value}>{children}</PushContext.Provider>;
}

export function usePush(): PushContextValue {
  const context = useContext(PushContext);
  if (!context) throw new Error('usePush must be used inside a PushProvider');
  return context;
}
