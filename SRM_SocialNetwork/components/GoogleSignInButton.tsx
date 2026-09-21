import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useAuthConfig } from '../hooks/useMeta';
import { ApiError } from '../lib/api';

WebBrowser.maybeCompleteAuthSession();

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

/**
 * expo-auth-session validates client ids when the hook RUNS, and throws if the current
 * platform has none - so the hook has to live in a component that only mounts once the
 * right id exists. Hooks cannot be called conditionally, components can.
 */
const PLATFORM_CLIENT_ID = Platform.select({
  android: ANDROID_CLIENT_ID,
  ios: IOS_CLIENT_ID,
  default: WEB_CLIENT_ID,
});

const MISSING_ID_ENV_VAR = Platform.select({
  android: 'EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID',
  ios: 'EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID',
  default: 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID',
});

function GoogleAuthButton() {
  const { signInWithGoogle } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    ...(WEB_CLIENT_ID ? { webClientId: WEB_CLIENT_ID } : {}),
    ...(ANDROID_CLIENT_ID ? { androidClientId: ANDROID_CLIENT_ID } : {}),
    ...(IOS_CLIENT_ID ? { iosClientId: IOS_CLIENT_ID } : {}),
  });

  useEffect(() => {
    if (!response) return;

    if (response.type === 'error') {
      setError('Google sign-in was cancelled or failed.');
      return;
    }
    if (response.type !== 'success') return;

    const idToken = response.params?.id_token;
    if (!idToken) {
      setError('Google did not return an ID token.');
      return;
    }

    setBusy(true);
    signInWithGoogle(idToken)
      .catch((caught) => {
        setError(caught instanceof ApiError ? caught.message : 'Google sign-in failed.');
      })
      .finally(() => setBusy(false));
  }, [response, signInWithGoogle]);

  return (
    <View>
      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>or</Text>
        <View style={styles.dividerLine} />
      </View>

      <TouchableOpacity
        style={[styles.googleBtn, (!request || busy) && styles.googleBtnDisabled]}
        disabled={!request || busy}
        onPress={() => {
          setError(null);
          void promptAsync();
        }}
        activeOpacity={0.85}
      >
        {busy ? (
          <ActivityIndicator size="small" color={COLORS.primaryDark} />
        ) : (
          <Text style={styles.googleBtnText}>Continue with Google</Text>
        )}
      </TouchableOpacity>

      {error && <Text style={styles.errorText}>{error}</Text>}

      <Text style={styles.disclaimer}>
        Google is a sign-in method only - your university email still decides verification.
      </Text>
    </View>
  );
}

/**
 * Renders nothing unless the SERVER says Google sign-in is configured. A button that cannot
 * work is worse than no button, and the server flag is the only source of truth for whether
 * /auth/google will accept a token.
 */
export function GoogleSignInButton() {
  const { data: config } = useAuthConfig();

  if (!config?.googleAuthEnabled) return null;

  if (!PLATFORM_CLIENT_ID) {
    return (
      <Text style={styles.configNote}>
        Google sign-in is enabled on the server, but {MISSING_ID_ENV_VAR} is not set in the
        app .env.
      </Text>
    );
  }

  return <GoogleAuthButton />;
}

const styles = StyleSheet.create({
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: COLORS.borderBeige },
  dividerText: { fontSize: 11, color: COLORS.mutedText, marginHorizontal: 10 },
  googleBtn: {
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.cardBackground,
  },
  googleBtnDisabled: { opacity: 0.5 },
  googleBtnText: { fontSize: 14, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  errorText: { fontSize: 12, color: '#B23A3A', marginTop: 8, textAlign: 'center' },
  disclaimer: {
    fontSize: 10,
    color: COLORS.mutedText,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 14,
  },
  configNote: {
    fontSize: 11,
    color: COLORS.mutedText,
    textAlign: 'center',
    marginTop: 14,
    lineHeight: 16,
  },
});
