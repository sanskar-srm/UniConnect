import { Stack } from 'expo-router';
import React from 'react';
import { useTheme } from '../../theme';

/** Welcome -> email -> code. Back from the email step returns to Welcome. */
export const unstable_settings = { initialRouteName: 'welcome' };

export default function AuthLayout() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="welcome" />
      <Stack.Screen name="sign-in" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="verify" options={{ animation: 'slide_from_right' }} />
    </Stack>
  );
}
