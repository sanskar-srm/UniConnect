import { useRouter } from 'expo-router';
import { GraduationCap, Mail, ShieldCheck } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { COLORS, FONTS } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { useAuthConfig, useUniversities } from '../../hooks/useMeta';
import { ApiError } from '../../lib/api';
import { API_URL } from '../../lib/config';

export default function SignInScreen() {
  const router = useRouter();
  const { requestOtp, sessionExpired } = useAuth();
  const { data: config } = useAuthConfig();
  const { data: universities } = useUniversities();

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [needsName, setNeedsName] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verifiedDomains = (universities ?? [])
    .flatMap((university) => university.emailDomains)
    .slice(0, 3);

  const handleContinue = async () => {
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setError('Enter your university email address.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const result = await requestOtp({
        email: trimmedEmail,
        ...(needsName && fullName.trim() ? { fullName: fullName.trim() } : {}),
      });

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
      if (caught instanceof ApiError) {
        // The server is the one that knows whether this email already has an account.
        if (caught.message.toLowerCase().includes('fullname')) {
          setNeedsName(true);
          setError('First time here - tell us your name to create your account.');
        } else {
          setError(caught.message);
        }
      } else {
        setError('Something went wrong. Try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingWrapper dismissOnTouchOutside>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.logoBadge}>
            <GraduationCap size={28} color={COLORS.whiteText} />
          </View>

          <Text style={styles.title}>
            Uni<Text style={styles.titleAccent}>Connect</Text>
          </Text>
          <Text style={styles.subtitle}>VERIFIED ACADEMIC NETWORK</Text>

          {sessionExpired && (
            <View style={styles.noticeBanner}>
              <Text style={styles.noticeText}>
                Your session expired. Sign in again to continue.
              </Text>
            </View>
          )}

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Sign in with your university email</Text>
            <Text style={styles.cardSubtitle}>
              We send a {config?.otpLength ?? 6}-digit code. No passwords, ever.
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
                editable={!submitting}
              />
            </View>

            {needsName && (
              <View style={styles.inputWrapper}>
                <ShieldCheck size={16} color={COLORS.mutedText} />
                <TextInput
                  style={styles.input}
                  placeholder="Your full name"
                  placeholderTextColor={COLORS.mutedText}
                  value={fullName}
                  onChangeText={setFullName}
                  autoCapitalize="words"
                  editable={!submitting}
                />
              </View>
            )}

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

          {verifiedDomains.length > 0 && (
            <Text style={styles.footerNote}>
              Verified domains: {verifiedDomains.join(', ')}. Other addresses can sign in but
              stay limited until manually verified.
            </Text>
          )}

          <Text style={styles.apiNote}>API: {API_URL}</Text>
        </ScrollView>
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF7F2' },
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
  noticeBanner: {
    backgroundColor: COLORS.subCardBackground,
    borderColor: '#F5DCA8',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  noticeText: { fontSize: 12, color: COLORS.grantText, fontWeight: FONTS.semibold as any },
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
  footerNote: {
    fontSize: 11,
    color: COLORS.mutedText,
    textAlign: 'center',
    marginTop: 18,
    lineHeight: 16,
  },
  apiNote: {
    fontSize: 10,
    color: COLORS.mutedText,
    textAlign: 'center',
    marginTop: 10,
    opacity: 0.7,
  },
});
