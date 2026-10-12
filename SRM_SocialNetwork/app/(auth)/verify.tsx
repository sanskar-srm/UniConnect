import { useLocalSearchParams, useRouter } from 'expo-router';
import { MailCheck } from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { BackButton } from '../../components/BackButton';
import { currentConsent } from '../../components/ConsentCheckbox';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { KeyboardAwareScrollView } from '../../components/KeyboardAwareScrollView';
import { useAuth } from '../../context/AuthContext';
import { useAuthConfig } from '../../hooks/useMeta';
import { ApiError } from '../../lib/api';
import { haptics } from '../../lib/haptics';
import { useTheme } from '../../theme';

export default function VerifyScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{
    email: string;
    purpose?: string;
    resendAfter?: string;
    devCode?: string;
    /** '1' when the Terms / Privacy box was ticked on the previous screen. */
    consent?: string;
  }>();

  const { verifyOtp, requestOtp } = useAuth();
  const { data: config } = useAuthConfig();
  const codeLength = config?.otpLength ?? 6;

  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();
  const shake = useSharedValue(0);

  // A wrong or expired code shakes the boxes (and buzzes), so the failure is felt, not only read.
  useEffect(() => {
    if (!error) return;
    haptics.error();
    if (reduceMotion) return;
    shake.value = withSequence(
      withTiming(-9, { duration: 45 }),
      withRepeat(withTiming(9, { duration: 70 }), 3, true),
      withTiming(0, { duration: 45 }),
    );
  }, [error, reduceMotion, shake]);

  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  const [devCode, setDevCode] = useState(params.devCode || '');
  const [cooldown, setCooldown] = useState(() => Number(params.resendAfter ?? 60) || 60);
  const inputRef = useRef<TextInput>(null);

  const isSignup = params.purpose === 'SIGNUP';

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    const timeout = setTimeout(() => inputRef.current?.focus(), 350);
    return () => clearTimeout(timeout);
  }, []);

  const boxes = useMemo(() => Array.from({ length: codeLength }), [codeLength]);

  const submit = async (value: string) => {
    if (value.length !== codeLength || submitting) return;

    setSubmitting(true);
    setError(null);

    try {
      await verifyOtp(params.email, value, params.consent === '1' ? currentConsent() : undefined);
      // The root navigator takes it from here: registration for an account that has not
      // finished it (Student or Faculty form, by email domain), otherwise the app.
    } catch (caught) {
      setCode('');
      setError(caught instanceof ApiError ? caught.message : 'Verification failed. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleChange = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, codeLength);
    setCode(digits);
    setError(null);
    if (digits.length === codeLength) void submit(digits);
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;

    setResending(true);
    setError(null);

    try {
      const result = await requestOtp({ email: params.email });
      setDevCode(result.devCode ?? '');
      setCooldown(result.resendAfterSeconds || 60);
      setCode('');
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not resend the code.');
    } finally {
      setResending(false);
    }
  };

  return (
    <SafeAreaView className="bg-background flex-1">
      <KeyboardAvoidingWrapper dismissOnTouchOutside>
        <View className="px-4 pt-2">
          <BackButton onPress={() => router.back()} />
        </View>

        <KeyboardAwareScrollView contentContainerClassName="grow items-center justify-center p-6">
          <View className="bg-brand-soft h-[72px] w-[72px] items-center justify-center rounded-full">
            <View className="bg-brand h-14 w-14 items-center justify-center rounded-full">
              <MailCheck size={26} color={colors.onAccent} />
            </View>
          </View>

          <Text accessibilityRole="header" className="mt-4 text-[22px] font-extrabold tracking-tight">{isSignup ? 'Confirm your email' : 'Welcome back'}</Text>
          <Text className="mt-1.5 text-center text-[13px] leading-5 text-subtle">
            We sent a {codeLength}-digit code to{'\n'}
            <Text className="text-secondary-foreground text-[13px] font-bold">{params.email}</Text>
          </Text>

          <Animated.View style={shakeStyle}>
            <Pressable
              onPress={() => inputRef.current?.focus()}
              className="mt-7 flex-row"
              accessibilityRole="button"
              accessibilityLabel={`Code, ${code.length} of ${codeLength} digits entered`}
            >
              {boxes.map((_, index) => (
                <View
                  key={index}
                  className={cn(
                    'mx-1 h-14 w-12 items-center justify-center rounded-2xl border-[1.5px]',
                    code[index] ? 'bg-card border-primary' : index === code.length ? 'bg-brand-soft border-brand' : 'bg-card border-border',
                    error && 'border-destructive/60',
                  )}
                >
                  <Text className="text-[22px] font-bold">{code[index] ?? ''}</Text>
                </View>
              ))}
            </Pressable>
          </Animated.View>

          <TextInput
            ref={inputRef}
            style={{ position: 'absolute', opacity: 0, height: 1, width: 1 }}
            value={code}
            onChangeText={handleChange}
            keyboardType="number-pad"
            maxLength={codeLength}
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            editable={!submitting}
            caretHidden
          />

          {submitting && <ActivityIndicator color={colors.brand} style={{ marginTop: 14 }} />}
          {error && <Text className="text-destructive mt-3.5 text-center text-xs">{error}</Text>}

          {devCode ? (
            <Pressable
              onPress={() => handleChange(devCode)}
              className="mt-5 items-center rounded-xl border border-notice-border bg-notice px-5 py-2.5 active:opacity-80"
            >
              <Text className="text-[9px] font-bold tracking-[0.8px] text-notice-foreground">
                DEV MODE - server returned the code
              </Text>
              <Text className="mt-0.5 text-[22px] font-bold tracking-[6px] text-notice-foreground">{devCode}</Text>
              <Text className="text-muted-foreground mt-0.5 text-[10px]">Tap to fill</Text>
            </Pressable>
          ) : null}

          <Button variant="ghost" className="mt-5 opacity-100" onPress={handleResend} disabled={cooldown > 0 || resending}>
            <Text className={cn('text-[13px]', cooldown > 0 ? 'text-muted-foreground font-medium' : 'text-brand font-bold')}>
              {resending ? 'Sending...' : cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
            </Text>
          </Button>
        </KeyboardAwareScrollView>
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}
