import { useRouter } from 'expo-router';
import { ChevronRight, FileText, ShieldCheck } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { BrandMark } from '../components/BrandMark';
import { ConsentCheckbox, currentConsent } from '../components/ConsentCheckbox';
import { LEGAL_DOCUMENT_ORDER, LEGAL_DOCUMENTS, LEGAL_VERSIONS } from '../content/legal';
import { useAuth } from '../context/AuthContext';
import { ApiError, api } from '../lib/api';
import { confirmAction } from '../lib/confirm';
import { toast } from '../lib/toast';
import { useTheme } from '../theme';

/**
 * Shown by the root navigator whenever the signed-in account has not accepted the Terms and
 * Privacy Policy versions in force: accounts created before consent was recorded, sign-ins from
 * older builds, and everyone after a document version is bumped. Nothing else is reachable until
 * the user accepts (or signs out); the documents themselves stay readable.
 */
export default function ConsentScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { user, applyUser, refreshUser, signOut } = useAuth();
  const [agreed, setAgreed] = useState(false);
  const [missing, setMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accepted = user?.consent?.accepted ?? null;
  const serverVersions = user?.consent?.current;
  // The server is ahead of this build: it would refuse the versions this app can show.
  const appOutdated =
    !!serverVersions &&
    (serverVersions.termsVersion !== LEGAL_VERSIONS.terms || serverVersions.privacyVersion !== LEGAL_VERSIONS.privacy);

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
        setError('The documents were updated while you were reading. Please update the app and try again.');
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
          {accepted ? 'We have updated our terms' : 'Before you continue'}
        </Text>
        <Text className="text-muted-foreground mt-1.5 text-center text-[13px] leading-[19px]">
          {accepted
            ? `Please review and accept the current Terms (v${LEGAL_VERSIONS.terms}) and Privacy Policy (v${LEGAL_VERSIONS.privacy}) to keep using UniConnect.`
            : 'Please review how UniConnect works and how we handle your data, and confirm you agree.'}
        </Text>

        <Card className="mt-5 gap-0 rounded-2xl p-1.5">
          {LEGAL_DOCUMENT_ORDER.map((id) => {
            const doc = LEGAL_DOCUMENTS[id];
            return (
              <Pressable
                key={id}
                onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: id } })}
                className="min-h-[52px] flex-row items-center gap-3 rounded-xl px-2.5 active:opacity-70"
                accessibilityRole="link"
                accessibilityLabel={`Read ${doc.title}`}
              >
                <FileText size={18} color={colors.brand} />
                <View className="flex-1">
                  <Text className="text-[14px] font-semibold">{doc.title}</Text>
                  <Text className="text-muted-foreground text-[11.5px]">Version {doc.version}</Text>
                </View>
                <ChevronRight size={18} color={colors.mutedForeground} />
              </Pressable>
            );
          })}
        </Card>

        <View className="bg-brand-soft mt-4 flex-row items-start gap-2.5 rounded-2xl p-3.5">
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
              A newer version of the terms is in force than this version of the app can show. Update UniConnect from
              your app store to continue.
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
              { title: 'Sign out?', message: 'You can accept the terms the next time you sign in.', confirmLabel: 'Sign out' },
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
