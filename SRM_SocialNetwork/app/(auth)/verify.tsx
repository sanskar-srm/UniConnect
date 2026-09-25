import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, MailCheck } from 'lucide-react-native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { KeyboardAwareScrollView } from '../../components/KeyboardAwareScrollView';
import { COLORS, FONTS } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { useAuthConfig } from '../../hooks/useMeta';
import { ApiError } from '../../lib/api';

export default function VerifyScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    email: string;
    purpose?: string;
    resendAfter?: string;
    devCode?: string;
  }>();

  const { verifyOtp, requestOtp } = useAuth();
  const { data: config } = useAuthConfig();
  const codeLength = config?.otpLength ?? 6;

  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
      await verifyOtp(params.email, value);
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
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingWrapper dismissOnTouchOutside>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ArrowLeft size={20} color={COLORS.primaryDark} />
          </TouchableOpacity>
        </View>

        <KeyboardAwareScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.iconBadge}>
            <MailCheck size={26} color={COLORS.whiteText} />
          </View>

          <Text style={styles.title}>{isSignup ? 'Confirm your email' : 'Welcome back'}</Text>
          <Text style={styles.subtitle}>
            We sent a {codeLength}-digit code to{'\n'}
            <Text style={styles.email}>{params.email}</Text>
          </Text>

          <TouchableOpacity
            activeOpacity={1}
            onPress={() => inputRef.current?.focus()}
            style={styles.boxesRow}
          >
            {boxes.map((_, index) => (
              <View
                key={index}
                style={[
                  styles.box,
                  index === code.length && styles.boxActive,
                  code[index] ? styles.boxFilled : null,
                ]}
              >
                <Text style={styles.boxText}>{code[index] ?? ''}</Text>
              </View>
            ))}
          </TouchableOpacity>

          <TextInput
            ref={inputRef}
            style={styles.hiddenInput}
            value={code}
            onChangeText={handleChange}
            keyboardType="number-pad"
            maxLength={codeLength}
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            editable={!submitting}
            caretHidden
          />

          {submitting && <ActivityIndicator color={COLORS.accentOrange} style={{ marginTop: 6 }} />}
          {error && <Text style={styles.errorText}>{error}</Text>}

          {devCode ? (
            <TouchableOpacity style={styles.devCodeBanner} onPress={() => handleChange(devCode)}>
              <Text style={styles.devCodeLabel}>DEV MODE - server returned the code</Text>
              <Text style={styles.devCodeValue}>{devCode}</Text>
              <Text style={styles.devCodeHint}>Tap to fill</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            onPress={handleResend}
            disabled={cooldown > 0 || resending}
            style={styles.resendBtn}
          >
            <Text style={[styles.resendText, cooldown > 0 && styles.resendDisabled]}>
              {resending
                ? 'Sending...'
                : cooldown > 0
                  ? `Resend code in ${cooldown}s`
                  : 'Resend code'}
            </Text>
          </TouchableOpacity>
        </KeyboardAwareScrollView>
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF7F2' },
  header: { paddingHorizontal: 16, paddingTop: 8 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: COLORS.accentOrange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: FONTS.bold as any,
    color: COLORS.darkText,
    marginTop: 14,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.secondaryText,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  email: { fontWeight: FONTS.bold as any, color: COLORS.primaryDark },
  boxesRow: { flexDirection: 'row', marginTop: 26 },
  box: {
    width: 44,
    height: 54,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.borderBeige,
    backgroundColor: COLORS.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 4,
  },
  boxActive: { borderColor: COLORS.accentOrange },
  boxFilled: { borderColor: COLORS.primaryBrown },
  boxText: { fontSize: 20, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  hiddenInput: { position: 'absolute', opacity: 0, height: 1, width: 1 },
  errorText: { fontSize: 12, color: '#B23A3A', marginTop: 14, textAlign: 'center' },
  devCodeBanner: {
    marginTop: 22,
    backgroundColor: COLORS.subCardBackground,
    borderWidth: 1,
    borderColor: '#F5DCA8',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  devCodeLabel: {
    fontSize: 9,
    fontWeight: FONTS.bold as any,
    color: COLORS.grantText,
    letterSpacing: 0.8,
  },
  devCodeValue: {
    fontSize: 22,
    fontWeight: FONTS.bold as any,
    color: COLORS.grantText,
    letterSpacing: 6,
    marginTop: 2,
  },
  devCodeHint: { fontSize: 10, color: COLORS.mutedText, marginTop: 2 },
  resendBtn: { marginTop: 22, padding: 8 },
  resendText: { fontSize: 13, fontWeight: FONTS.bold as any, color: COLORS.accentOrange },
  resendDisabled: { color: COLORS.mutedText, fontWeight: FONTS.medium as any },
});
