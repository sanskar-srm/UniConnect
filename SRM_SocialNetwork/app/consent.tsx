import { ShieldCheck } from 'lucide-react-native';
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { BrandMark } from '../components/BrandMark';
import { ConsentCheckbox, currentConsent } from '../components/ConsentCheckbox';
import { CONSENT_VERSIONS } from '../constants/app';
import { useAuth } from '../context/AuthContext';
import { ApiError, api } from '../lib/api';
import { confirmAction } from '../lib/confirm';
import { toast } from '../lib/toast';
import { useTheme } from '../theme';

/**
 * Shown by the root navigator whenever the signed-in account has not accepted the consent
 * versions in force: accounts created before consent was recorded and sign-ins from older
 * builds. Nothing else is reachable until the user accepts (or signs out).
 */
export default function ConsentScreen() {
  const { colors } = useTheme();
  const { user, applyUser, refreshUser, signOut } = useAuth();
  const [agreed, setAgreed] = useState(false);
  const [missing, setMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accepted = user?.consent?.accepted ?? null;
  const serverVersions = user?.consent?.current;
  // The server is ahead of this build: it would refuse the versions this app can send.
  const appOutdated =
    !!serverVersions &&
    (serverVersions.termsVersion !== CONSENT_VERSIONS.terms || serverVersions.privacyVersion !== CONSENT_VERSIONS.privacy);

  const accept = async () => {
    if (!agreed) {
      setMissing(true);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      applyUser(await api.acceptConsent(currentConsent()));
      toast.success('Thanks - you are all set');
      // The root navigator moves on once consent.required is false.
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        await refreshUser();
        setError('The consent terms were updated while you were here. Please update the app and try again.');
      } else {
        setError(caught instanceof ApiError ? caught.message : 'Could not save. Check your connection and try again.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView className="bg-background flex-1">
      <ScrollView contentContainerClassName="grow p-5 pb-10" showsVerticalScrollIndicator={false}>
        <View className="mt-4 items-center">
          <BrandMark size={56} elevated />
        </View>
        <Text accessibilityRole="header" className="text-foreground mt-4 text-center text-[22px] font-extrabold tracking-tight">
          {accepted ? 'One quick confirmation' : 'Before you continue'}
        </Text>
        <Text className="text-muted-foreground mt-1.5 text-center text-[13px] leading-[19px]">
          {accepted
            ? 'Please confirm you are 18 or older to keep using UniConnect.'
            : 'Please confirm you are 18 or older to use UniConnect.'}
        </Text>

        <View className="bg-brand-soft mt-5 flex-row items-start gap-2.5 rounded-2xl p-3.5">
          <ShieldCheck size={18} color={colors.brand} />
          <Text className="flex-1 text-[12.5px] leading-[18px] text-subtle">
            We never sell your data, show ads, or share your email, date of birth or gender with other members. You
            can delete your account at any time from Settings.
          </Text>
        </View>

        {appOutdated ? (
          <View className="border-notice-border bg-notice mt-4 rounded-2xl border p-3.5">
            <Text className="text-notice-foreground text-[13px] font-semibold">Update required</Text>
            <Text className="text-notice-foreground mt-1 text-[12.5px] leading-[18px]">
              A newer version of the app is required to continue. Update UniConnect from your app store.
            </Text>
          </View>
        ) : (
          <View className="mt-5">
            <ConsentCheckbox
              checked={agreed}
              onChange={(value) => {
                setAgreed(value);
                if (value) setMissing(false);
              }}
              error={missing}
            />
            {missing ? (
              <Text className="text-destructive mt-2 text-xs">Tick the box to continue.</Text>
            ) : null}
            {error ? <Text className="text-destructive mt-2 text-xs">{error}</Text> : null}
            <Button
              size="lg"
              className="mt-4 h-12 rounded-xl"
              onPress={accept}
              loading={saving}
              accessibilityLabel="Accept and continue"
            >
              <Text className="font-bold">Accept and continue</Text>
            </Button>
          </View>
        )}

        <Button
          variant="ghost"
          className="mt-2"
          onPress={() =>
            confirmAction(
              { title: 'Sign out?', message: 'You can confirm again the next time you sign in.', confirmLabel: 'Sign out' },
              () => void signOut(),
            )
          }
        >
          <Text className="text-muted-foreground text-[13px] font-semibold">Not now - sign out</Text>
        </Button>
      </ScrollView>
    </SafeAreaView>
  );
}
