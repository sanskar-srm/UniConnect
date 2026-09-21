import { QueryClientProvider } from '@tanstack/react-query';
import { Stack, useRouter, useSegments } from 'expo-router';
import React, { useEffect } from 'react';
import { ActivityIndicator, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { useReactQueryAppState } from '../hooks/useReactQueryNative';
import { queryClient } from '../lib/queryClient';
import { COLORS, FONTS } from '../constants/theme';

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
  const { status } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (status === 'loading') return;

    const inAuthGroup = segments[0] === '(auth)';

    if (status === 'signedOut' && !inAuthGroup) {
      router.replace('/(auth)/sign-in');
    } else if (status === 'signedIn' && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [status, segments, router]);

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
    </Stack>
  );
}

export default function RootLayout() {
  useReactQueryAppState();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SafeAreaProvider>
          <StatusBar barStyle="dark-content" backgroundColor={COLORS.lightBeige} />
          <RootNavigator />
        </SafeAreaProvider>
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
