import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Bell, BellOff, BellRing, Send, Settings2 } from 'lucide-react-native';
import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { ScreenHeader } from '../components/ScreenHeader';
import { ErrorState } from '../components/StateViews';
import { usePush } from '../context/PushContext';
import { ApiError, api } from '../lib/api';
import { haptics } from '../lib/haptics';
import { openSystemNotificationSettings } from '../lib/push';
import { queryKeys } from '../lib/queryClient';
import { toast } from '../lib/toast';
import type { NotificationPreferences } from '../types';
import { useTheme } from '../theme';

/** All 7 category keys — used to build the "all on / all off" payload in one API call. */
const ALL_KEYS: (keyof NotificationPreferences)[] = [
  'messages',
  'announcements',
  'connections',
  'likes',
  'comments',
  'teams',
  'postReminders',
];

/** True when every category is on, false when at least one is off (master toggle state). */
function allEnabled(prefs: NotificationPreferences): boolean {
  return ALL_KEYS.every((k) => prefs[k]);
}

function PermissionCard() {
  const { colors } = useTheme();
  const { permission, enable } = usePush();

  if (permission === 'granted') {
    return (
      <Card className="gap-0 rounded-2xl p-3.5">
        <View className="flex-row items-center gap-3">
          <BellRing size={18} color={colors.success} />
          <Text className="flex-1 text-[13.5px] font-semibold">Notifications are on for this device</Text>
        </View>
      </Card>
    );
  }

  if (permission === 'unsupported') {
    return (
      <Card className="gap-0 rounded-2xl p-3.5">
        <View className="flex-row items-start gap-3">
          <BellOff size={18} color={colors.mutedForeground} />
          <Text className="flex-1 text-[13px] leading-[19px] text-subtle">
            Push notifications are not available here (the web version, or a build without notification
            support). Your choice below is still saved and applies on your phone.
          </Text>
        </View>
      </Card>
    );
  }

  const blocked = permission === 'blocked';
  return (
    <Card className="gap-0 rounded-2xl p-3.5">
      <View className="flex-row items-start gap-3">
        <Bell size={18} color={colors.brand} />
        <View className="flex-1">
          <Text className="text-[13.5px] font-semibold">
            {permission === 'undetermined' ? 'Get notified when it matters' : 'Notifications are off'}
          </Text>
          <Text className="mt-1 text-[12.5px] leading-[18px] text-subtle">
            {blocked
              ? 'Notifications are turned off for UniConnect in your phone settings. Turn them on there to get messages and announcements while the app is closed.'
              : 'We only notify you about messages, requests and announcements. You can change this any time.'}
          </Text>
        </View>
      </View>
      {blocked ? (
        <Button variant="outline" className="mt-3 h-10 rounded-xl" onPress={openSystemNotificationSettings}>
          <Settings2 size={15} color={colors.foreground} />
          <Text className="font-semibold">Open phone settings</Text>
        </Button>
      ) : (
        <Button
          className="mt-3 h-10 rounded-xl"
          onPress={async () => {
            const result = await enable();
            if (result === 'granted') toast.success('Notifications on');
            else if (result === 'blocked')
              toast.info('Notifications are off', 'You can turn them on in your phone settings.');
          }}
        >
          <Text className="font-semibold">Turn on notifications</Text>
        </Button>
      )}
    </Card>
  );
}

export default function NotificationSettingsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const { permission, requestPermission, syncDevice } = usePush();

  const prefs = useQuery({
    queryKey: queryKeys.notificationPreferences,
    queryFn: () => api.getNotificationPreferences(),
  });

  const setAll = (on: boolean) => {
    const previous = queryClient.getQueryData<NotificationPreferences>(queryKeys.notificationPreferences);
    if (previous) {
      const next = { ...previous };
      ALL_KEYS.forEach((k) => { next[k] = on; });
      queryClient.setQueryData(queryKeys.notificationPreferences, next);
    }
    return previous;
  };

  /**
   * The one master switch. Every flip is at most one request:
   * - on, push available: (system dialog if never asked) then PUT /push-tokens with
   *   notificationsEnabled - registers this phone and turns everything on together. If everything
   *   was already on server-side (only the phone permission was missing) and this phone is
   *   already registered, no request at all.
   * - on, blocked in the phone's settings: opens them; no request.
   * - off, or a build without push (web): PUT /notification-preferences with all categories.
   * Ignored while a flip is in flight, so rapid taps cannot queue requests.
   */
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const flip = async (on: boolean) => {
    if (busyRef.current || !prefs.data) return;
    const wasAllOn = allEnabled(prefs.data);
    if (on && permission === 'blocked') {
      openSystemNotificationSettings();
      return;
    }
    busyRef.current = true;
    setBusy(true);
    haptics.selection();
    let previous: NotificationPreferences | undefined;
    try {
      if (on && permission !== 'unsupported') {
        const allowed = permission === 'granted' ? 'granted' : await requestPermission();
        if (allowed !== 'granted') {
          if (allowed === 'blocked') toast.info('Notifications are off', 'You can turn them on in your phone settings.');
          return;
        }
        previous = setAll(true);
        if (!(await syncDevice(wasAllOn ? undefined : true))) throw new Error('not registered');
      } else {
        previous = setAll(on);
        queryClient.setQueryData(queryKeys.notificationPreferences, await api.updateNotificationPreferences(
          Object.fromEntries(ALL_KEYS.map((k) => [k, on])) as NotificationPreferences,
        ));
      }
    } catch (error) {
      if (previous) queryClient.setQueryData(queryKeys.notificationPreferences, previous);
      toast.error(
        'Not saved',
        error instanceof ApiError && error.status !== 429 ? error.message : 'Please try again in a little while.',
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const test = useMutation({
    mutationFn: () => api.sendTestPush(),
    onSuccess: (result) =>
      result.sent > 0
        ? toast.success('Test notification sent', 'It should arrive in a few seconds.')
        : toast.error('Not delivered', 'The push service did not accept it. Try again later.'),
    onError: (error) =>
      toast.error('Could not send', error instanceof ApiError ? error.message : 'Check your connection and try again.'),
  });

  // What the switch shows: on only when the server sends pushes AND this phone allows them.
  const prefsOn = prefs.data ? allEnabled(prefs.data) : false;
  const enabled = prefsOn && (permission === 'granted' || permission === 'unsupported');

  return (
    <SafeAreaView className="bg-background flex-1">
      <ScreenHeader title="Notifications" onBack={() => router.back()} titleClassName="text-secondary-foreground text-lg" />
      <ScrollView contentContainerClassName="p-4 pb-12" showsVerticalScrollIndicator={false}>
        <PermissionCard />

        <Text className="text-muted-foreground mb-2 mt-[18px] px-1 text-[11px] font-bold tracking-[0.8px]">
          PUSH NOTIFICATIONS
        </Text>

        {prefs.isError ? (
          <ErrorState error={prefs.error} onRetry={() => void prefs.refetch()} />
        ) : (
          <Card className="gap-0 rounded-2xl p-3.5">
            <Pressable
              className="min-h-[52px] flex-row items-center justify-between py-1"
              disabled={!prefs.data || busy}
              onPress={() => void flip(!enabled)}
              accessible={false}
            >
              <View className="flex-1 flex-row items-center gap-3 pr-2">
                <View className="bg-secondary h-8 w-8 items-center justify-center rounded-[10px]">
                  <Bell size={16} color={colors.secondaryForeground} />
                </View>
                <View className="flex-1">
                  <Text className="text-secondary-foreground text-[14px] font-semibold">
                    {enabled ? 'Push notifications on' : 'Push notifications off'}
                  </Text>
                  <Text className="text-muted-foreground mt-px text-[11.5px] leading-[16px]">
                    {enabled
                      ? 'Messages, requests, announcements, likes, comments, teams and reminders'
                      : 'No push alerts — activity still shows in the app'}
                  </Text>
                </View>
              </View>
              <Switch
                checked={enabled}
                disabled={!prefs.data || busy}
                onCheckedChange={(next) => void flip(next)}
                accessibilityLabel={
                  enabled
                    ? 'Push notifications on. Tap to turn off.'
                    : 'Push notifications off. Tap to turn on.'
                }
              />
            </Pressable>
          </Card>
        )}

        <Text className="text-muted-foreground mt-2 px-1 text-[11px] leading-[16px]">
          Applies to every phone you are signed in on. Activity in the app always shows everything.
        </Text>

        {permission === 'granted' ? (
          <Button
            variant="outline"
            className="mt-5 h-11 rounded-xl"
            loading={test.isPending}
            onPress={() => test.mutate()}
            accessibilityLabel="Send a test notification to this account's devices"
          >
            <Send size={15} color={colors.foreground} />
            <Text className="font-semibold">Send a test notification</Text>
          </Button>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
