import '../global.css';
import '../lib/nativewind-interop';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { PortalHost } from '@rn-primitives/portal';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack, useRouter, usePathname, useSegments, type Href } from 'expo-router';
import Head from 'expo-router/head';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from '../lib/toast';
import { StatusBar, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { configureReanimatedLogger, ReanimatedLogLevel } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Toaster } from 'sonner-native';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { PushProvider } from '../context/PushContext';
import { RealtimeProvider } from '../context/RealtimeContext';
import { useReactQueryAppState } from '../hooks/useReactQueryNative';
import { queryClient } from '../lib/queryClient';
import { AnimatedSplash } from '../components/AnimatedSplash';
import { RootKeyboardAvoidingView } from '../components/KeyboardAvoidingWrapper';
import { fontFamily, ThemeProvider, useTheme } from '../theme';

configureReanimatedLogger({
  level: ReanimatedLogLevel.warn,
  strict: false,
});

// The base route kept mounted behind modal screens (create-post, join-request, create-group).
// Without it, reloading or deep-linking straight into a modal wipes the screen behind it, and the
// modal mounts with no navigation context ("Couldn't find a navigation context"). Replaces the
// removed `initialRouteName` stack prop.
export const unstable_settings = {
  anchor: '(tabs)',
};

/**
 * Single source of navigation truth: the auth state decides which route group is allowed,
 * so no screen has to defend itself against a missing session.
 */
function RootNavigator() {
  const { status, user } = useAuth();
  const { colors, isDark } = useTheme();
  const segments = useSegments();
  const pathname = usePathname();
  const router = useRouter();
  /**
   * Where a deep link was headed before the gate below sent a signed-out visitor to Welcome.
   * Expo Router resolves a shared link to its route on its own, but the redirect here would
   * otherwise throw the destination away, and somebody tapping a friend's link would sign in
   * only to land on the feed. Held in a ref: remembering it must not re-run this effect.
   *
   * Only the path is kept, which is all our links carry - a shared document is
   * `/library/doc/<source>/<id>`, with nothing in the query string.
   */
  const pendingLink = useRef<Href | null>(null);
  const profileComplete = user?.profileComplete ?? false;
  // Servers before 13 Oct 2026 send no consent status; treat that as nothing to ask.
  const consentRequired = user?.consent?.required ?? false;
  // The animated splash stays over the app until the session is restored, then fades out.
  const [splashDone, setSplashDone] = useState(false);
  const hideSplash = useCallback(() => setSplashDone(true), []);

  useEffect(() => {
    if (status === 'loading') return;

    const inAuthGroup = segments[0] === '(auth)';
    const inSetup = segments[0] === 'profile-setup';
    const inConsent = segments[0] === 'consent';

    if (status === 'signedOut') {
      if (!inAuthGroup) {
        if (pathname && pathname !== '/') pendingLink.current = pathname as Href;
        router.replace('/(auth)/welcome');
      }
    } else if (consentRequired) {
      // Consent not accepted in its current version: nothing else until it is.
      if (!inConsent) router.replace('/consent');
    } else if (!profileComplete) {
      // Signed in but not registered (new, half-finished, or missing a field its role now
      // requires): the Student / Faculty registration form is the only reachable screen.
      if (!inSetup) router.replace('/profile-setup');
    } else if (inAuthGroup || inSetup || inConsent) {
      // Signing in finishes the journey a shared link started, if there was one.
      const resume = pendingLink.current;
      pendingLink.current = null;
      router.replace(resume ?? '/(tabs)');
    }
  }, [status, profileComplete, consentRequired, segments, pathname, router]);

  // Students registered before date of birth became required are asked once per launch, after
  // the splash - never blocked. The Profile tab keeps a button for it until it is added.
  const needsDateOfBirth = status === 'signedIn' && profileComplete && user?.needsDateOfBirth === true;
  const [askedForDob, setAskedForDob] = useState(false);
  useEffect(() => {
    if (!needsDateOfBirth || askedForDob || !splashDone) return;
    setAskedForDob(true);
    toast.info('Add your date of birth', 'It is now required for student profiles. Add it from Profile → Edit profile.');
  }, [needsDateOfBirth, askedForDob, splashDone]);

  // The splash keeps the same slot in the tree whether or not the app is loaded, so it is not
  // remounted (and its intro replayed) when loading finishes.
  return (
    <>
      {status === 'loading' ? (
        <View style={[styles.root, { backgroundColor: colors.background }]} />
      ) : (
        <>
          <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="comments" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen
              name="create-post"
              options={{
                animation: 'slide_from_bottom',
                presentation: 'modal',
              }}
            />
            <Stack.Screen name="settings" options={{ animation: 'slide_from_left' }} />
            <Stack.Screen name="about" options={{ animation: 'slide_from_left' }} />
            <Stack.Screen name="consent" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="delete-account" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="notification-settings" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="profile-setup" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="edit-profile" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="chat/[id]" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="user/[id]" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="club/[id]" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="library/[kind]" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="library/upload" options={{ animation: 'slide_from_bottom' }} />
            {/* A shared document link. Transparent and un-animated: the screen itself draws
                nothing, and the sheet inside it does its own slide up from the bottom. */}
            <Stack.Screen
              name="library/doc/[source]/[id]"
              options={{
                presentation: 'transparentModal',
                animation: 'none',
                contentStyle: { backgroundColor: 'transparent' },
              }}
            />
            <Stack.Screen name="group-info/[id]" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="search-users" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="message-requests" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen
              name="join-request"
              options={{
                animation: 'slide_from_bottom',
                presentation: 'modal',
              }}
            />
            <Stack.Screen name="join-requests/[postId]" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen
              name="create-group"
              options={{
                animation: 'slide_from_bottom',
                presentation: 'modal',
              }}
            />
          </Stack>
        </>
      )}
      {splashDone ? null : <AnimatedSplash ready={status !== 'loading'} onDone={hideSplash} />}
    </>
  );
}

export default function RootLayout() {
  useReactQueryAppState();

  return (
    <GestureHandlerRootView style={styles.root}>
      {/* Expo Router's static renderer emits an empty Helmet <title> unless a route sets one,
          which left the document title blank (bad for screen readers, tabs and search results).
          This is the app-wide default; individual routes can override it with their own Head. */}
      <Head>
        <title>UniConnect</title>
      </Head>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RealtimeProvider>
            <PushProvider>
              <SafeAreaProvider>
                <ThemeProvider>
                  {/* The app is edge-to-edge (safe-area insets are handled per screen), so the
                      provider must not pad for the system bars itself. */}
                  <KeyboardProvider statusBarTranslucent navigationBarTranslucent preserveEdgeToEdge>
                    <BottomSheetModalProvider>
                      <RootKeyboardAvoidingView>
                        <RootNavigator />
                        {/* Dialogs and popovers from components/ui render here, above every screen. */}
                        <PortalHost />
                        <AppToaster />
                      </RootKeyboardAvoidingView>
                    </BottomSheetModalProvider>
                  </KeyboardProvider>
                </ThemeProvider>
              </SafeAreaProvider>
            </PushProvider>
          </RealtimeProvider>
        </AuthProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

/** Non-blocking feedback (lib/toast.ts). Themed, above the floating tab bar. */
function AppToaster() {
  const { colors, scheme } = useTheme();
  return (
    <Toaster
      theme={scheme}
      position="bottom-center"
      offset={96}
      duration={2600}
      swipeToDismissDirection="left"
      toastOptions={{
        style: {
          backgroundColor: colors.elevated,
          borderColor: colors.border,
          borderWidth: StyleSheet.hairlineWidth,
        },
        titleStyle: { color: colors.foreground, fontFamily, fontWeight: '600' },
        descriptionStyle: { color: colors.mutedForeground, fontFamily },
      }}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
