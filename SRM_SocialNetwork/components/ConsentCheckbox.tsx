import { useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { LEGAL_VERSIONS, MINIMUM_AGE_YEARS } from '../content/legal';
import { haptics } from '../lib/haptics';
import type { ConsentInput } from '../types';
import { useTheme } from '../theme';

/** The consent the server records when this box was ticked (current document versions). */
export function currentConsent(): ConsentInput {
  return { termsVersion: LEGAL_VERSIONS.terms, privacyVersion: LEGAL_VERSIONS.privacy, ageConfirmed: true };
}

/**
 * "I am 18 or older and agree to the Terms & Conditions and Privacy Policy", with both documents
 * one tap away. Unticked by default - consent has to be an active choice.
 */
export function ConsentCheckbox({
  checked,
  onChange,
  error,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Shown when the user tries to continue without ticking. */
  error?: boolean;
}) {
  const router = useRouter();
  const { colors } = useTheme();

  const openDoc = (doc: 'terms' | 'privacy') => router.push({ pathname: '/legal/[doc]', params: { doc } });

  return (
    <View className="flex-row items-start gap-2.5">
      <Pressable
        onPress={() => {
          haptics.selection();
          onChange(!checked);
        }}
        hitSlop={10}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        aria-checked={checked}
        accessibilityLabel={`I am ${MINIMUM_AGE_YEARS} or older and agree to the Terms and Conditions and the Privacy Policy`}
        className={cn(
          'mt-0.5 h-[22px] w-[22px] items-center justify-center rounded-md border-2',
          error && !checked ? 'border-destructive' : 'border-border',
        )}
        style={checked ? { backgroundColor: colors.brand, borderColor: colors.brand } : undefined}
      >
        {checked ? <Check size={14} color={colors.onAccent} strokeWidth={3} /> : null}
      </Pressable>
      <Text className="flex-1 text-[12.5px] leading-[19px] text-subtle" onPress={() => onChange(!checked)}>
        I am {MINIMUM_AGE_YEARS} or older and agree to the{' '}
        <Text
          className="text-brand text-[12.5px] font-semibold underline"
          onPress={() => openDoc('terms')}
          accessibilityRole="link"
        >
          Terms & Conditions
        </Text>{' '}
        and{' '}
        <Text
          className="text-brand text-[12.5px] font-semibold underline"
          onPress={() => openDoc('privacy')}
          accessibilityRole="link"
        >
          Privacy Policy
        </Text>
        .
      </Text>
    </View>
  );
}
