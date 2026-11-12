import { Check } from 'lucide-react-native';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { CONSENT_VERSIONS, MINIMUM_AGE_YEARS } from '../constants/app';
import { haptics } from '../lib/haptics';
import type { ConsentInput } from '../types';
import { useTheme } from '../theme';

/** The consent the server records when this box was ticked (current consent versions). */
export function currentConsent(): ConsentInput {
  return { termsVersion: CONSENT_VERSIONS.terms, privacyVersion: CONSENT_VERSIONS.privacy, ageConfirmed: true };
}

/**
 * "I am 18 or older", unticked by default - consent has to be an active choice.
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
  const { colors } = useTheme();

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
        accessibilityLabel={`I am ${MINIMUM_AGE_YEARS} or older`}
        className={cn(
          'mt-0.5 h-[22px] w-[22px] items-center justify-center rounded-md border-2',
          error && !checked ? 'border-destructive' : 'border-border',
        )}
        style={checked ? { backgroundColor: colors.brand, borderColor: colors.brand } : undefined}
      >
        {checked ? <Check size={14} color={colors.onAccent} strokeWidth={3} /> : null}
      </Pressable>
      <Text className="flex-1 text-[12.5px] leading-[19px] text-subtle" onPress={() => onChange(!checked)}>
        I am {MINIMUM_AGE_YEARS} or older.
      </Text>
    </View>
  );
}
