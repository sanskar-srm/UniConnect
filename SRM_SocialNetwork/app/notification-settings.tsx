import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  Bell,
  BellOff,
  BellRing,
  Heart,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Send,
  Settings2,
  Timer,
  UserPlus,
  UsersRound,
} from 'lucide-react-native';
import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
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
import type { NotificationCategory, NotificationPreferences } from '../types';
import { useTheme } from '../theme';

const CATEGORIES: { key: NotificationCategory; label: string; description: string; Icon: typeof Bell }[] = [
  {
    key: 'messages',
    label: 'Messages',
    description: 'Messages, message requests, accepted requests and new groups (never the message text)',
    Icon: MessageCircle,
  },
  { key: 'announcements', label: 'Announcements', description: 'Announcements from faculty', Icon: Megaphone },
  { key: 'connections', label: 'Connections', description: 'Connection requests and accepted requests', Icon: UserPlus },
  { key: 'likes', label: 'Likes & reactions', description: 'Likes, up-ranks, poll votes and quiz answers on your posts', Icon: Heart },
  { key: 'comments', label: 'Comments', description: 'Comments on your posts and replies in discussions you joined', Icon: MessageSquare },
  {
    key: 'teams',
    label: 'Teams, hackathons & meetups',
    description: 'Join requests and answers, full teams, members leaving, people joining your events',
    Icon: UsersRound,
  },
  { key: 'postReminders', label: 'Post updates', description: 'Posts ending, removed automatically or by an admin', Icon: Timer },
];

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
            Push notifications are not available here (the web version, or a build without notification support). Your
            choices below are still saved and apply on your phone.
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
              : 'We only notify you about messages, requests, announcements and the categories you keep on below. You can change this any time.'}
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
            else if (result === 'blocked') toast.info('Notifications are off', 'You can turn them on in your phone settings.');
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
  const { permission } = usePush();

  const prefs = useQuery({ queryKey: queryKeys.notificationPreferences, queryFn: () => api.getNotificationPreferences() });

  const update = useMutation({
    mutationFn: (change: Partial<NotificationPreferences>) => api.updateNotificationPreferences(change),
    onMutate: async (change) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.notificationPreferences });
      const previous = queryClient.getQueryData<NotificationPreferences>(queryKeys.notificationPreferences);
      if (previous) queryClient.setQueryData(queryKeys.notificationPreferences, { ...previous, ...change });
      return { previous };
    },
    onError: (error, _change, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.notificationPreferences, context.previous);
      toast.error('Not saved', error instanceof ApiError ? error.message : 'Check your connection and try again.');
    },
    onSuccess: (saved) => queryClient.setQueryData(queryKeys.notificationPreferences, saved),
  });

  const test = useMutation({
    mutationFn: () => api.sendTestPush(),
    onSuccess: (result) =>
      result.sent > 0
        ? toast.success('Test notification sent', 'It should arrive in a few seconds.')
        : toast.error('Not delivered', 'The push service did not accept it. Try again later.'),
    onError: (error) =>
      toast.error('Could not send', error instanceof ApiError ? error.message : 'Check your connection and try again.'),
  });

  return (
    <SafeAreaView className="bg-background flex-1">
      <ScreenHeader title="Notifications" onBack={() => router.back()} titleClassName="text-secondary-foreground text-lg" />
      <ScrollView contentContainerClassName="p-4 pb-12" showsVerticalScrollIndicator={false}>
        <PermissionCard />

        <Text className="text-muted-foreground mb-2 mt-[18px] px-1 text-[11px] font-bold tracking-[0.8px]">
          WHAT TO NOTIFY ME ABOUT
        </Text>
        {prefs.isError ? (
          <ErrorState error={prefs.error} onRetry={() => void prefs.refetch()} />
        ) : (
          <Card className="gap-0 rounded-2xl p-3.5">
            {CATEGORIES.map(({ key, label, description, Icon }, index) => {
              const value = prefs.data?.[key] ?? true;
              return (
                <View key={key}>
                  {index > 0 ? <Separator className="my-2" /> : null}
                  <Pressable
                    className="min-h-[48px] flex-row items-center justify-between py-1"
                    disabled={!prefs.data}
                    onPress={() => {
                      haptics.selection();
                      update.mutate({ [key]: !value });
                    }}
                    // The Switch is the accessible control; the row only widens the tap target.
                    accessible={false}
                  >
                    <View className="flex-1 flex-row items-center gap-3 pr-2">
                      <View className="bg-secondary h-8 w-8 items-center justify-center rounded-[10px]">
                        <Icon size={16} color={colors.secondaryForeground} />
                      </View>
                      <View className="flex-1">
                        <Text className="text-secondary-foreground text-[13.5px] font-medium">{label}</Text>
                        <Text className="text-muted-foreground mt-px text-[11px] leading-[15px]">{description}</Text>
                      </View>
                    </View>
                    <Switch
                      checked={value}
                      disabled={!prefs.data}
                      onCheckedChange={(next) => update.mutate({ [key]: next })}
                      accessibilityLabel={`${label}. ${description}`}
                    />
                  </Pressable>
                </View>
              );
            })}
          </Card>
        )}
        <Text className="text-muted-foreground mt-2 px-1 text-[11px] leading-[16px]">
          These apply to every phone you are signed in on. Activity in the app always shows everything.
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
