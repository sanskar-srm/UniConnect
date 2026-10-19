import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { useAuth } from '../context/AuthContext';
import { useAuthConfig } from '../hooks/useMeta';
import { ApiError } from '../lib/api';
import type { ConsentInput } from '../types';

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

/** `consent` is null until the sign-in screen's Terms / Privacy box is ticked. */
function GoogleAuthButton({ consent }: { consent: ConsentInput | null }) {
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
    signInWithGoogle(idToken, consent ?? undefined)
      .catch((caught) => {
        setError(caught instanceof ApiError ? caught.message : 'Google sign-in failed.');
      })
      .finally(() => setBusy(false));
  }, [response, signInWithGoogle, consent]);

  return (
    <View>
      <View className="my-4 flex-row items-center">
        <Separator className="flex-1" />
        <Text className="text-muted-foreground mx-2.5 text-[11px]">or</Text>
        <Separator className="flex-1" />
      </View>

      <Button
        variant="outline"
        size="lg"
        className="bg-card h-12 rounded-xl"
        // Tappable without the consent tick, so the reason can be said out loud instead of
        // leaving a greyed-out button the member cannot explain (18 Oct 2026).
        disabled={!request}
        loading={busy}
        onPress={() => {
          if (!consent) {
            setError('Tick the box above to confirm your age and accept the Terms and Privacy Policy.');
            return;
          }
          setError(null);
          void promptAsync();
        }}
      >
        <Text className="text-sm font-bold">Continue with Google</Text>
      </Button>

      {error && <Text className="text-destructive mt-2 text-center text-xs">{error}</Text>}

    </View>
  );
}

/**
 * Renders nothing unless the SERVER says Google sign-in is configured. A button that cannot
 * work is worse than no button, and the server flag is the only source of truth for whether
 * /auth/google will accept a token.
 */
export function GoogleSignInButton({ consent }: { consent: ConsentInput | null }) {
  const { data: config } = useAuthConfig();

  if (!config?.googleAuthEnabled) return null;

  if (!PLATFORM_CLIENT_ID) {
    return (
      <Text className="text-muted-foreground mt-3.5 text-center text-[11px] leading-4">
        Google sign-in is enabled on the server, but {MISSING_ID_ENV_VAR} is not set in the
        app .env.
      </Text>
    );
  }

  return <GoogleAuthButton consent={consent} />;
}
