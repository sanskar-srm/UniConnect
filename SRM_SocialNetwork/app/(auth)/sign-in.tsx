import { useRouter } from 'expo-router';
import { Mail } from 'lucide-react-native';
import React, { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { isAdminEmail } from '../../constants/admin';
import { BrandMark } from '../../components/BrandMark';
import { BackButton } from '../../components/BackButton';
import { ConsentCheckbox, currentConsent } from '../../components/ConsentCheckbox';
import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { KeyboardAwareScrollView } from '../../components/KeyboardAwareScrollView';
import { useAuth } from '../../context/AuthContext';
import { useAuthConfig, useUniversities } from '../../hooks/useMeta';
import { ApiError } from '../../lib/api';
import { API_URL } from '../../lib/config';
import { useTheme } from '../../theme';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Step 1: the university email. Only the two university domains get a code - the server
 * enforces that and decides Student or Faculty from the domain; this screen just says so
 * up front. New and returning users use the same step: the server knows which they are.
 */
export default function SignInScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { requestOtp } = useAuth();
  const { data: config } = useAuthConfig();
  const { data: universities } = useUniversities();

  const [email, setEmail] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [consentMissing, setConsentMissing] = useState(false);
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
    if (knownDomains.length > 0 && !knownDomains.includes(domain) && !isAdminEmail(trimmedEmail)) {
      setError(
        `Use your university email: ${[
          ...studentDomains.map((item) => `@${item} (students)`),
          ...facultyDomains.map((item) => `@${item} (faculty)`),
        ].join(' or ')}.`,
      );
      return;
    }
    if (!agreed) {
      setConsentMissing(true);
      setError('Tick the box to confirm your age and accept the Terms and Privacy Policy.');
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
          // The verify step sends the accepted versions with the code (recorded server-side).
          consent: '1',
        },
      });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Something went wrong. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView className="bg-background flex-1">
      <View className="px-4 pt-2">
        <BackButton onPress={() => (router.canGoBack() ? router.back() : router.replace('/(auth)/welcome'))} />
      </View>
      <KeyboardAvoidingWrapper dismissOnTouchOutside>
        <KeyboardAwareScrollView contentContainerClassName="grow justify-center p-6" showsVerticalScrollIndicator={false}>
          <View className="items-center">
            <BrandMark size={64} elevated />
          </View>

          <Text className="text-foreground mt-3.5 text-center text-[26px] font-extrabold tracking-tight">
            Uni<Text className="text-brand text-[26px] font-extrabold">Connect</Text>
          </Text>
          <Text className="text-muted-foreground mb-6 mt-0.5 text-center text-[10px] font-bold tracking-[1.2px]">
            VERIFIED ACADEMIC NETWORK
          </Text>

          <Card className="gap-4 rounded-3xl py-5">
            <CardHeader className="px-5">
              <CardTitle className="text-base font-bold">Enter your university email</CardTitle>
              <CardDescription className="text-xs">
                We send a {config?.otpLength ?? 6}-digit code. New here? The same code creates your account.
              </CardDescription>
            </CardHeader>

            <CardContent className="px-5">
              <View className="justify-center">
                <View pointerEvents="none" className="absolute left-3 z-10">
                  <Mail size={16} color={colors.mutedForeground} />
                </View>
                <Input
                  className="bg-background h-12 rounded-xl pl-9 text-sm sm:h-12"
                  placeholder="reg_no@stu.srmuniversity.ac.in"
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
                  aria-invalid={!!error}
                />
              </View>

              <View className="mt-4">
                <ConsentCheckbox
                  checked={agreed}
                  onChange={(value) => {
                    setAgreed(value);
                    if (value) {
                      setConsentMissing(false);
                      setError(null);
                    }
                  }}
                  error={consentMissing}
                />
              </View>

              {error && <Text className="text-destructive mt-2 text-xs">{error}</Text>}

              <Button size="lg" className="mt-4 h-12 rounded-xl" onPress={handleContinue} loading={submitting}>
                <Text className="font-bold">Send verification code</Text>
              </Button>

              <GoogleSignInButton consent={agreed ? currentConsent() : null} />
            </CardContent>
          </Card>

          {knownDomains.length > 0 && (
            <View className="mt-4 items-center self-center">
              {studentDomains.map((domain) => (
                <Text key={`s-${domain}`} className="text-[11.5px] leading-[18px] text-subtle">
                  <Text className="text-muted-foreground text-[11.5px] font-bold">Students </Text>@{domain}
                </Text>
              ))}
              {facultyDomains.map((domain) => (
                <Text key={`f-${domain}`} className="text-[11.5px] leading-[18px] text-subtle">
                  <Text className="text-muted-foreground text-[11.5px] font-bold">Faculty </Text>@{domain}
                </Text>
              ))}
            </View>
          )}

          <Text className="text-muted-foreground mt-2.5 text-center text-[10px] opacity-70">API: {API_URL}</Text>
        </KeyboardAwareScrollView>
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}
