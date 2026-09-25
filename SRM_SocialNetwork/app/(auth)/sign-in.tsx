import { useRouter } from 'expo-router';
import { ArrowLeft, GraduationCap, Mail } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { KeyboardAwareScrollView } from '../../components/KeyboardAwareScrollView';
import { COLORS, FONTS } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { useAuthConfig, useUniversities } from '../../hooks/useMeta';
import { ApiError } from '../../lib/api';
import { API_URL } from '../../lib/config';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Step 1: the university email. Only the two university domains get a code - the server
 * enforces that and decides Student or Faculty from the domain; this screen just says so
 * up front. New and returning users use the same step: the server knows which they are.
 */
export default function SignInScreen() {
  const router = useRouter();
  const { requestOtp } = useAuth();
  const { data: config } = useAuthConfig();
  const { data: universities } = useUniversities();

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const studentDomains = [...new Set((universities ?? []).flatMap((university) => university.emailDomains))];
  const facultyDomains = [...new Set((universities ?? []).flatMap((university) => university.facultyEmailDomains))];
  const knownDomains = [...studentDomains, ...facultyDomains];

  const handleContinue = async () => {
    // Same normalisation the server applies: surrounding spaces and case never matter.
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setError('Enter your university email address.');
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError('That does not look like an email address.');
      return;
    }
    const domain = trimmedEmail.slice(trimmedEmail.lastIndexOf('@') + 1);
    if (knownDomains.length > 0 && !knownDomains.includes(domain)) {
      setError(
        `Use your university email: ${[
          ...studentDomains.map((item) => `@${item} (students)`),
          ...facultyDomains.map((item) => `@${item} (faculty)`),
        ].join(' or ')}.`,
      );
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const result = await requestOtp({ email: trimmedEmail });

      router.push({
        pathname: '/(auth)/verify',
        params: {
          email: result.email,
          purpose: result.purpose,
          resendAfter: String(result.resendAfterSeconds),
          devCode: result.devCode ?? '',
        },
      });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Something went wrong. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(auth)/welcome'))}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeft size={20} color={COLORS.primaryDark} />
        </TouchableOpacity>
      </View>
      <KeyboardAvoidingWrapper dismissOnTouchOutside>
        <KeyboardAwareScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.logoBadge}>
            <GraduationCap size={28} color={COLORS.whiteText} />
          </View>

          <Text style={styles.title}>
            Uni<Text style={styles.titleAccent}>Connect</Text>
          </Text>
          <Text style={styles.subtitle}>VERIFIED ACADEMIC NETWORK</Text>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Enter your university email</Text>
            <Text style={styles.cardSubtitle}>
              We send a {config?.otpLength ?? 6}-digit code. New here? The same code creates your
              account.
            </Text>

            <View style={styles.inputWrapper}>
              <Mail size={16} color={COLORS.mutedText} />
              <TextInput
                style={styles.input}
                placeholder="reg_no@stu.srmuniversity.ac.in"
                placeholderTextColor={COLORS.mutedText}
                value={email}
                onChangeText={(value) => {
                  setEmail(value);
                  setError(null);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="emailAddress"
                autoComplete="email"
                returnKeyType="send"
                onSubmitEditing={() => void handleContinue()}
                editable={!submitting}
              />
            </View>

            {error && <Text style={styles.errorText}>{error}</Text>}

            <TouchableOpacity
              style={[styles.primaryBtn, submitting && styles.primaryBtnDisabled]}
              onPress={handleContinue}
              disabled={submitting}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator color={COLORS.whiteText} size="small" />
              ) : (
                <Text style={styles.primaryBtnText}>Send verification code</Text>
              )}
            </TouchableOpacity>

            <GoogleSignInButton />
          </View>

          {knownDomains.length > 0 && (
            <View style={styles.domainCard}>
              {studentDomains.map((domain) => (
                <Text key={`s-${domain}`} style={styles.domainLine}>
                  <Text style={styles.domainRole}>Students </Text>@{domain}
                </Text>
              ))}
              {facultyDomains.map((domain) => (
                <Text key={`f-${domain}`} style={styles.domainLine}>
                  <Text style={styles.domainRole}>Faculty </Text>@{domain}
                </Text>
              ))}
            </View>
          )}

          <Text style={styles.apiNote}>API: {API_URL}</Text>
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
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: COLORS.primaryBrown,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: FONTS.bold as any,
    color: COLORS.primaryDark,
    textAlign: 'center',
    marginTop: 12,
    letterSpacing: -0.5,
  },
  titleAccent: { color: COLORS.accentOrange },
  subtitle: {
    fontSize: 10,
    fontWeight: FONTS.bold as any,
    color: COLORS.mutedText,
    textAlign: 'center',
    letterSpacing: 1.2,
    marginTop: 2,
    marginBottom: 24,
  },
  card: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 20,
  },
  cardTitle: { fontSize: 16, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  cardSubtitle: { fontSize: 12, color: COLORS.mutedText, marginTop: 4, marginBottom: 16 },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 10,
    backgroundColor: '#FCFAF7',
  },
  input: {
    flex: 1,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    paddingHorizontal: 8,
    fontSize: 14,
    color: COLORS.darkText,
  },
  errorText: { fontSize: 12, color: '#B23A3A', marginBottom: 8, marginTop: 2 },
  primaryBtn: {
    backgroundColor: COLORS.primaryBrown,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  primaryBtnDisabled: { opacity: 0.6 },
  primaryBtnText: {
    color: COLORS.whiteText,
    fontWeight: FONTS.bold as any,
    fontSize: 14,
  },
  domainCard: {
    marginTop: 16,
    alignSelf: 'center',
    alignItems: 'center',
  },
  domainLine: { fontSize: 11.5, color: COLORS.secondaryText, lineHeight: 18 },
  domainRole: { fontWeight: FONTS.bold as any, color: COLORS.mutedText },
  apiNote: {
    fontSize: 10,
    color: COLORS.mutedText,
    textAlign: 'center',
    marginTop: 10,
    opacity: 0.7,
  },
});
