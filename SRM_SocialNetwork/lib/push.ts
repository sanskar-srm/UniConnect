import { Asset } from 'expo-asset';
import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import type * as NotificationsTypes from 'expo-notifications';
import type { Href } from 'expo-router';
import { Linking, Platform } from 'react-native';
import { ApiError, api } from './api';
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

/** The last registration the server accepted: { userId, token, deviceToken } as JSON. */
const REGISTRATION_KEY = 'pushRegistration';
/** Before 14 Oct 2026 only the Expo token was stored; still read so sign-out can remove it. */
const LEGACY_TOKEN_KEY = 'pushToken';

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
  /** POST /users/me/push/test - no longer called by the app, still the way to prove delivery on a
   *  new device (there is no Firebase console for this project). */
  | { kind: 'test' }
  | { kind: 'welcome' };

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
    case 'welcome':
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
    case 'test':
      return '/(tabs)/notifications';
    case 'welcome':
      return null;
  }
}

if (Notifications) {
  // Notifications that arrive while the app is open: shown as a banner, except messages of the
  // chat already on screen (they appear in the thread instead). The badge follows the unread
  // Activity count (PushProvider), not individual pushes.
  //
  // This handler IS the iOS foreground banner. iOS shows nothing in the foreground on its own, so
  // the usual advice for a raw FCM integration is to add Notifee or post a local notification by
  // hand - neither is needed here: expo-notifications implements
  // userNotificationCenter(_:willPresent:) and turns `shouldShowBanner` / `shouldShowList` /
  // `shouldPlaySound` into the presentation options it hands back to iOS. Do not add a second
  // notification library on top of this; two libraries claiming
  // UNUserNotificationCenterDelegate drop or duplicate callbacks.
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
      importance: AndroidImportance.HIGH,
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

let permissionRequestInFlight: Promise<PushPermission> | null = null;

/** Shows the system dialog (Android: after creating the channels, so it can appear at all). */
export async function requestPushPermission(): Promise<PushPermission> {
  if (!Notifications) return 'unsupported';
  if (permissionRequestInFlight) return permissionRequestInFlight;
  const run = (async () => {
    try {
      await ensureChannels();
      return toPermission(await Notifications.requestPermissionsAsync());
    } catch {
      return 'unsupported';
    } finally {
      permissionRequestInFlight = null;
    }
  })();
  permissionRequestInFlight = run;
  return run;
}

/**
 * iOS: the image is a notification attachment, which must be a local file the system can move
 * into its own store - so a fresh copy of the bundled image each time. Android shows the image
 * from the app's resources instead (plugins/withNotificationLargeIcon.js).
 */
async function welcomeAttachment(): Promise<NotificationsTypes.NotificationContentAttachmentIos[]> {
  if (Platform.OS !== 'ios') return [];
  try {
    const asset = await Asset.fromModule(require('../assets/images/welcome-notification.png')).downloadAsync();
    if (!asset.localUri) return [];
    const copy = new File(Paths.cache, `welcome-${Date.now()}.png`);
    new File(asset.localUri).copySync(copy);
    return [{ identifier: 'welcome', url: copy.uri, type: 'public.png' } as NotificationsTypes.NotificationContentAttachmentIos];
  } catch {
    return [];
  }
}

const WELCOME_NOTIF_KEY = 'welcomeNotificationShown';
let welcomeNotificationInFlight = false;

export async function resetWelcomeNotification(userId?: string | null): Promise<void> {
  const key = userId ? `${WELCOME_NOTIF_KEY}_${userId}` : WELCOME_NOTIF_KEY;
  await preferenceStorage.write(key, '');
}

/**
 * A local "Welcome to UniConnect" notification after notifications are allowed. Shown
 * only once per user when notifications are allowed; never throws. Its image is
 * assets/images/welcome-notification.png - replace that file (keep the name, PNG) to change it.
 */
export async function showWelcomeNotification(userId?: string | null): Promise<void> {
  if (!Notifications || welcomeNotificationInFlight) return;
  try {
    if ((await getPushPermission()) !== 'granted') return;
    const key = userId ? `${WELCOME_NOTIF_KEY}_${userId}` : WELCOME_NOTIF_KEY;
    const alreadyShown = await preferenceStorage.read(key);
    if (alreadyShown === '1') return;

    welcomeNotificationInFlight = true;
    await ensureChannels();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Welcome to UniConnect',
        body: 'You are all set - connect with your campus, join teams and stay on top of announcements.',
        data: { kind: 'welcome' },
        attachments: await welcomeAttachment(),
      },
      trigger: Platform.OS === 'android' ? { channelId: 'activity' } : null,
    });
    await preferenceStorage.write(key, '1');
  } catch {
    /* a missed welcome is not worth an error */
  } finally {
    welcomeNotificationInFlight = false;
  }
}

function projectId(): string | undefined {
  const fromConfig = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
  return fromConfig ?? Constants.easConfig?.projectId;
}

interface Registration {
  userId: string;
  /** Expo push token (what the server stores). */
  token: string;
  /** FCM / APNs token the Expo token was derived from. */
  deviceToken: string;
  /** When the server last confirmed it (ms). */
  at: number;
}

/** Re-confirmed this often even when nothing changed, so a token the server dropped (sign out
 *  everywhere from another phone, an admin action) comes back: at most one request a week. */
const RECONFIRM_MS = 7 * 24 * 60 * 60 * 1000;

async function readRegistration(): Promise<Registration | null> {
  const raw = await preferenceStorage.read(REGISTRATION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<Registration>;
    return parsed.userId && parsed.token && parsed.deviceToken && typeof parsed.at === 'number'
      ? (parsed as Registration)
      : null;
  } catch {
    return null;
  }
}

async function clearRegistration(): Promise<void> {
  await preferenceStorage.write(REGISTRATION_KEY, '');
  await preferenceStorage.write(LEGACY_TOKEN_KEY, '');
}

/**
 * Why this is careful: fetching a token makes the native module emit the "new token" event too
 * (expo-notifications PushTokenModule), so a token listener that fetched and registered again
 * looped forever in release builds - a PUT /push-tokens per round trip until the server's
 * limiter answered 429, and on regardless. Now:
 * - the device token is fetched here and nowhere else, and remembered before anything else
 *   happens, so the event it triggers is recognised as ours and ignored (onPushTokenChange);
 * - the server is called only when the token or the signed-in account differs from the last
 *   registration it accepted (stored on the device), to flip the master switch, or once a week
 *   to re-confirm (RECONFIRM_MS);
 * - one registration at a time (a second caller shares the one in flight);
 * - no retries: a failure waits for the next launch / sign-in, and a 429 silences registration
 *   for as long as Retry-After says.
 */
let lastDeviceToken: string | null = null;
let inFlight: Promise<boolean> | null = null;
let blockedUntil = 0;

async function register(
  userId: string,
  options: { deviceToken?: string; notificationsEnabled?: boolean },
): Promise<boolean> {
  if (!Notifications) return false;
  if (Date.now() < blockedUntil) return false;
  if ((await getPushPermission()) !== 'granted') return false;
  await ensureChannels();

  const deviceToken = options.deviceToken ?? String((await Notifications.getDevicePushTokenAsync()).data);
  lastDeviceToken = deviceToken;

  const saved = await readRegistration();
  const sameDevice = saved?.deviceToken === deviceToken;
  const fresh = saved !== null && Date.now() - saved.at < RECONFIRM_MS;
  if (sameDevice && fresh && saved?.userId === userId && options.notificationsEnabled === undefined) {
    return true; // Nothing changed: no request.
  }

  const token = sameDevice
    ? saved!.token
    : (
        await Notifications.getExpoPushTokenAsync({
          projectId: projectId(),
          // Passing the device token stops getExpoPushTokenAsync fetching (and emitting) it again.
          devicePushToken: { type: Platform.OS as 'ios' | 'android', data: deviceToken },
        })
      ).data;

  await api.registerPushToken({
    token,
    platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
    ...(Constants.expoConfig?.version ? { appVersion: Constants.expoConfig.version } : {}),
    ...(saved && saved.token !== token ? { previousToken: saved.token } : {}),
    ...(options.notificationsEnabled !== undefined ? { notificationsEnabled: options.notificationsEnabled } : {}),
  });
  await preferenceStorage.write(REGISTRATION_KEY, JSON.stringify({ userId, token, deviceToken, at: Date.now() } satisfies Registration));
  await preferenceStorage.write(LEGACY_TOKEN_KEY, '');
  return true;
}

/**
 * Make sure this device is registered for `userId`'s pushes. Cheap to call: when nothing changed
 * since the last successful registration it makes no request at all. `notificationsEnabled`
 * (the master switch) always sends, and sets the preference in the same request. Resolves false
 * when push is unavailable, not allowed, or the request failed - it never throws or retries.
 */
export function syncPushRegistration(
  userId: string,
  options: { deviceToken?: string; notificationsEnabled?: boolean } = {},
): Promise<boolean> {
  // A plain sync while another is running would do the same work: share it.
  if (inFlight && options.notificationsEnabled === undefined && !options.deviceToken) return inFlight;
  const previous = inFlight ?? Promise.resolve(true);
  const run: Promise<boolean> = previous
    .catch(() => false)
    .then(() => register(userId, options))
    .catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 429) {
        blockedUntil = Date.now() + (error.retryAfterSeconds ?? 60 * 60) * 1000;
      }
      // Offline, a simulator without push, missing FCM / APNs credentials: try again at the next
      // launch or sign-in, never in a loop.
      return false;
    })
    .finally(() => {
      if (inFlight === run) inFlight = null;
    });
  inFlight = run;
  return run;
}

/** Before signing out: one request to stop this device receiving the account's pushes. */
let unregistering: Promise<void> | null = null;
export function unregisterPush(): Promise<void> {
  unregistering ??= (async () => {
    const token = (await readRegistration())?.token ?? (await preferenceStorage.read(LEGACY_TOKEN_KEY));
    // Cleared first: whatever happens to the request, the next account registers afresh.
    await clearRegistration();
    blockedUntil = 0;
    if (!token) return;
    try {
      await api.removePushToken(token);
    } catch {
      /* the server also moves the token on the next sign-in and drops ones Expo rejects */
    }
  })().finally(() => {
    unregistering = null;
  });
  return unregistering;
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

/**
 * The push service rotated this device's token. Only a token that differs from the newest one
 * already seen gets through - fetching a token fires this event too (see register()).
 * Returns the unsubscribe function.
 */
export function onPushTokenChange(listener: (deviceToken: string) => void): () => void {
  if (!Notifications) return noop;
  const subscription = Notifications.addPushTokenListener(({ data }) => {
    const deviceToken = String(data);
    if (deviceToken === lastDeviceToken) return;
    lastDeviceToken = deviceToken;
    listener(deviceToken);
  });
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
