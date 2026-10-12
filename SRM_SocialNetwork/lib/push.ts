import Constants from 'expo-constants';
import type * as NotificationsTypes from 'expo-notifications';
import type { Href } from 'expo-router';
import { Linking, Platform } from 'react-native';
import { api } from './api';
import { preferenceStorage } from './storage';

/**
 * Push notifications (expo-notifications + Expo's push service -> FCM / APNs). The server decides
 * what to send (Backend/src/services/push.service.ts); this module owns the device side:
 * permission, Android channels, the push token, the foreground behaviour and where a tap goes.
 *
 * Remote push needs a development or release build - it does not work in Expo Go on Android, on
 * the web, or without the EAS project's FCM / APNs credentials (see Progress.md).
 */

type NotificationsModule = typeof NotificationsTypes;

/**
 * expo-notifications is loaded lazily: a dev client or APK built before the package was added has
 * no native module, and a top-level import would throw while the module graph loads - taking the
 * whole app (every route) down with it. Here that just means push is unavailable on that build.
 */
const Notifications: NotificationsModule | null = (() => {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as NotificationsModule;
  } catch {
    return null;
  }
})();

/** Push can work on this build and platform (native module present, not web). */
export const PUSH_SUPPORTED = Notifications !== null;

/**
 * - granted: notifications allowed (iOS provisional counts)
 * - undetermined: never asked - show the explainer first
 * - denied: refused, but the system dialog can still be shown again (Android)
 * - blocked: refused for good - only the system settings can change it
 * - unsupported: web, or a build without the notifications native module
 */
export type PushPermission = 'granted' | 'undetermined' | 'denied' | 'blocked' | 'unsupported';

const TOKEN_KEY = 'pushToken';

/** The chat currently on screen: its message pushes are not shown as banners. */
let activeConversationId: string | null = null;

export function setActiveConversation(conversationId: string | null) {
  activeConversationId = conversationId;
}

/** What the server puts in `data` (PushData in push.service.ts). */
type PushData =
  | { kind: 'conversation'; conversationId: string }
  | { kind: 'message-requests' }
  | { kind: 'post'; postId: string }
  | { kind: 'activity' }
  | { kind: 'test' };

function readData(raw: unknown): PushData | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  switch (data.kind) {
    case 'conversation':
      return typeof data.conversationId === 'string' ? { kind: 'conversation', conversationId: data.conversationId } : null;
    case 'post':
      return typeof data.postId === 'string' ? { kind: 'post', postId: data.postId } : null;
    case 'message-requests':
    case 'activity':
    case 'test':
      return { kind: data.kind };
    default:
      return null;
  }
}

/** Where tapping a notification goes; null = just open the app. */
export function routeForNotification(raw: unknown): Href | null {
  const data = readData(raw);
  if (!data) return null;
  switch (data.kind) {
    case 'conversation':
      return { pathname: '/chat/[id]', params: { id: data.conversationId } };
    case 'message-requests':
      return '/message-requests';
    case 'post':
      return { pathname: '/comments', params: { postId: data.postId } };
    case 'activity':
      return '/(tabs)/notifications';
    case 'test':
      return null;
  }
}

if (Notifications) {
  // Notifications that arrive while the app is open: shown as a banner, except messages of the
  // chat already on screen (they appear in the thread instead). The badge follows the unread
  // Activity count (PushProvider), not individual pushes.
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const data = readData(notification.request.content.data);
      const inOpenChat = data?.kind === 'conversation' && data.conversationId === activeConversationId;
      return {
        shouldShowBanner: !inOpenChat,
        shouldShowList: !inOpenChat,
        shouldPlaySound: !inOpenChat,
        shouldSetBadge: false,
      };
    },
  });
}

/** Android 13+ shows the permission dialog only once a channel exists, so create them first. */
async function ensureChannels(): Promise<void> {
  if (!Notifications || Platform.OS !== 'android') return;
  const { AndroidImportance } = Notifications;
  // Ids match CHANNEL_BY_CATEGORY on the server.
  const channels = [
    { id: 'messages', name: 'Messages', description: 'New messages and message requests', importance: AndroidImportance.HIGH },
    { id: 'announcements', name: 'Announcements', description: 'Announcements from faculty', importance: AndroidImportance.HIGH },
    {
      id: 'activity',
      name: 'Activity',
      description: 'Connections, likes, team requests and post reminders',
      importance: AndroidImportance.DEFAULT,
    },
  ];
  await Promise.all(
    channels.map(({ id, ...channel }) => Notifications.setNotificationChannelAsync(id, channel)),
  );
}

function toPermission(status: NotificationsTypes.NotificationPermissionsStatus): PushPermission {
  if (status.granted) return 'granted';
  if (Notifications && status.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return 'granted';
  if (status.status === 'undetermined') return 'undetermined';
  return status.canAskAgain ? 'denied' : 'blocked';
}

export async function getPushPermission(): Promise<PushPermission> {
  if (!Notifications) return 'unsupported';
  try {
    return toPermission(await Notifications.getPermissionsAsync());
  } catch {
    return 'unsupported';
  }
}

/** Shows the system dialog. Call only after the explainer, from a user action. */
export async function requestPushPermission(): Promise<PushPermission> {
  if (!Notifications) return 'unsupported';
  try {
    await ensureChannels();
    return toPermission(await Notifications.requestPermissionsAsync());
  } catch {
    return 'unsupported';
  }
}

function projectId(): string | undefined {
  const fromConfig = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
  return fromConfig ?? Constants.easConfig?.projectId;
}

/**
 * Get this device's Expo push token and store it for the signed-in account. Safe to call on
 * every launch (the server upserts it). Returns false when push is unavailable here.
 */
export async function registerForPush(): Promise<boolean> {
  if (!Notifications) return false;
  try {
    if ((await getPushPermission()) !== 'granted') return false;
    await ensureChannels();
    const token = (await Notifications.getExpoPushTokenAsync({ projectId: projectId() })).data;
    await api.registerPushToken({
      token,
      platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
      ...(Constants.expoConfig?.version ? { appVersion: Constants.expoConfig.version } : {}),
    });
    await preferenceStorage.write(TOKEN_KEY, token);
    return true;
  } catch {
    // Offline, a simulator without push, or missing FCM / APNs credentials. The next launch
    // tries again.
    return false;
  }
}

/** Before signing out: stop this device receiving the account's notifications. Best effort. */
export async function unregisterPush(): Promise<void> {
  const token = await preferenceStorage.read(TOKEN_KEY);
  if (!token) return;
  try {
    await api.removePushToken(token);
  } catch {
    /* the server also drops tokens Expo reports as unregistered */
  }
  await preferenceStorage.write(TOKEN_KEY, '');
}

export async function setAppBadge(count: number): Promise<void> {
  if (!Notifications) return;
  try {
    await Notifications.setBadgeCountAsync(Math.max(0, count));
  } catch {
    /* launchers without badges */
  }
}

export function openSystemNotificationSettings(): void {
  void Linking.openSettings();
}

const noop = () => undefined;

/** The push service rotated this device's token. Returns the unsubscribe function. */
export function onPushTokenChange(listener: () => void): () => void {
  if (!Notifications) return noop;
  const subscription = Notifications.addPushTokenListener(listener);
  return () => subscription.remove();
}

/** A notification arrived while the app is open. */
export function onNotificationReceived(listener: () => void): () => void {
  if (!Notifications) return noop;
  const subscription = Notifications.addNotificationReceivedListener(listener);
  return () => subscription.remove();
}

/**
 * Taps on notifications, including (once) the tap that launched the app from a quit state.
 * `open` gets where the tap should go.
 */
export function onNotificationTap(open: (href: Href) => void, includeLaunch: boolean): () => void {
  if (!Notifications) return noop;
  const handle = (response: NotificationsTypes.NotificationResponse) => {
    const href = routeForNotification(response.notification.request.content.data);
    if (href) open(href);
  };
  if (includeLaunch) {
    const launch = Notifications.getLastNotificationResponse();
    if (launch) {
      handle(launch);
      Notifications.clearLastNotificationResponse();
    }
  }
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}
