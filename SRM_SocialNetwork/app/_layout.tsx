import '../global.css';
import '../lib/nativewind-interop';
import { PortalHost } from '@rn-primitives/portal';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack, useRouter, useSegments } from 'expo-router';
import React, { useEffect } from 'react';
import { ActivityIndicator, StatusBar, StyleSheet, Text, View } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { configureReanimatedLogger, ReanimatedLogLevel } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { RealtimeProvider } from '../context/RealtimeContext';
import { useReactQueryAppState } from '../hooks/useReactQueryNative';
import { queryClient } from '../lib/queryClient';
import { COLORS, FONTS } from '../constants/theme';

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

function SplashGate() {
  return (
    <View style={styles.splash}>
      <ActivityIndicator size="large" color={COLORS.accentOrange} />
      <Text style={styles.splashText}>UniConnect</Text>
    </View>
  );
}

/**
 * Single source of navigation truth: the auth state decides which route group is allowed,
 * so no screen has to defend itself against a missing session.
 */
function RootNavigator() {
  const { status, user } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const profileComplete = user?.profileComplete ?? false;

  useEffect(() => {
    if (status === 'loading') return;

    const inAuthGroup = segments[0] === '(auth)';
    const inSetup = segments[0] === 'profile-setup';

    if (status === 'signedOut') {
      if (!inAuthGroup) router.replace('/(auth)/welcome');
    } else if (!profileComplete) {
      // Signed in but not registered (new, half-finished, or missing a field its role now
      // requires): the Student / Faculty registration form is the only reachable screen.
      if (!inSetup) router.replace('/profile-setup');
    } else if (inAuthGroup || inSetup) {
      router.replace('/(tabs)');
    }
  }, [status, profileComplete, segments, router]);

  if (status === 'loading') return <SplashGate />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#FAF7F2' },
      }}
    >
      <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="comments" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen
        name="create-post"
        options={{ animation: 'slide_from_bottom', presentation: 'modal' }}
      />
      <Stack.Screen name="settings" options={{ animation: 'slide_from_left' }} />
      <Stack.Screen name="about" options={{ animation: 'slide_from_left' }} />
      <Stack.Screen name="profile-setup" options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="edit-profile" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="chat/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="user/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="group-info/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="search-users" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="message-requests" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen
        name="join-request"
        options={{ animation: 'slide_from_bottom', presentation: 'modal' }}
      />
      <Stack.Screen name="join-requests/[postId]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen
        name="create-group"
        options={{ animation: 'slide_from_bottom', presentation: 'modal' }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  useReactQueryAppState();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RealtimeProvider>
          <SafeAreaProvider>
            {/* The app is edge-to-edge (safe-area insets are handled per screen), so the
                provider must not pad for the system bars itself. */}
            <KeyboardProvider statusBarTranslucent navigationBarTranslucent preserveEdgeToEdge>
              <StatusBar barStyle="dark-content" backgroundColor={COLORS.lightBeige} />
              <RootNavigator />
              {/* Dialogs and popovers from components/ui render here, above every screen. */}
              <PortalHost />
            </KeyboardProvider>
          </SafeAreaProvider>
        </RealtimeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FAF7F2',
  },
  splashText: {
    marginTop: 14,
    fontSize: 15,
    fontWeight: FONTS.bold as any,
    color: COLORS.primaryDark,
    letterSpacing: 0.5,
  },
});
