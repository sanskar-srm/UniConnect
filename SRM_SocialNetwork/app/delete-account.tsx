import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { CircleCheck, Clock, MailCheck, ShieldAlert, Trash2, TriangleAlert } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { KeyboardAwareScrollView } from '../components/KeyboardAwareScrollView';
import { ScreenHeader } from '../components/ScreenHeader';
import { ErrorState } from '../components/StateViews';
import { DELETION_PROCESSING_DAYS, LEGAL_ENTITY } from '../content/legal';
import { useAuth } from '../context/AuthContext';
import { useAuthConfig } from '../hooks/useMeta';
import { ApiError, api } from '../lib/api';
import { confirmAction } from '../lib/confirm';
import { haptics } from '../lib/haptics';
import { queryKeys } from '../lib/queryClient';
import { toast } from '../lib/toast';
import type { DeletionRequest } from '../types';
import { useTheme } from '../theme';

type Step = 'explain' | 'verify' | 'reason' | 'confirm';
const STEPS: Step[] = ['explain', 'verify', 'reason', 'confirm'];
const STEP_LABEL: Record<Step, string> = {
  explain: 'What happens',
  verify: 'Confirm it is you',
  reason: 'Reason (optional)',
  confirm: 'Final check',
};

const DELETED = [
  'Your profile: name, photo, bio, department, branch, date of birth and gender',
  'Your posts, photos, confessions, comments, likes, up-ranks, votes and quiz answers',
  'Your connections, message requests and the messages you sent',
  'Your notifications, notification settings and registered devices',
  'Your sign-in sessions',
];

const RETAINED = [
  'Registration details, for up to 180 days after closure where the IT (Intermediary Guidelines) Rules, 2021 require it, or longer if a court or law-enforcement order requires us to preserve them',
  'A record of this request and of the terms you accepted, as evidence that we met our legal obligations',
  'Server logs, until they expire on our hosting provider\'s schedule',
];

const REASONS = [
  'I no longer use UniConnect',
  'I graduated or left the university',
  'Privacy concerns',
  'I have another account',
  'Too many notifications',
];

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}

function Bullet({ children, tone }: { children: string; tone: 'destructive' | 'muted' }) {
  return (
    <View className="flex-row items-start gap-2.5">
      <View className={cn('mt-[8px] h-[5px] w-[5px] rounded-full', tone === 'destructive' ? 'bg-destructive' : 'bg-muted-foreground')} />
      <Text className="flex-1 text-[13px] leading-[19px] text-subtle">{children}</Text>
    </View>
  );
}

/** The current request, when one is in progress or finished. */
function RequestStatus({ request, onCancelled }: { request: DeletionRequest; onCancelled: () => void }) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const cancel = useMutation({
    mutationFn: () => api.cancelDeletionRequest(),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.deletionRequest, updated);
      toast.success('Deletion request cancelled', 'Your account stays as it is.');
      onCancelled();
    },
    onError: (error) => {
      toast.error('Could not cancel', error instanceof ApiError ? error.message : 'Check your connection and try again.');
      void queryClient.invalidateQueries({ queryKey: queryKeys.deletionRequest });
    },
  });

  if (request.status === 'PENDING') {
    return (
      <Card className="gap-0 rounded-2xl p-4">
        <View className="flex-row items-center gap-2">
          <Clock size={18} color={colors.brand} />
          <Text accessibilityRole="header" className="text-[15px] font-bold">
            Deletion requested
          </Text>
        </View>
        <Text className="mt-2 text-[13px] leading-[19px] text-subtle">
          You asked to delete your account on {formatDate(request.requestedAt)}. It will be processed by{' '}
          {formatDate(request.processBy)}. Until then your account works as normal, and you can change your mind.
        </Text>
        {request.reason ? (
          <Text className="text-muted-foreground mt-2 text-[12px]">Reason: {request.reason}</Text>
        ) : null}
        <Button
          variant="outline"
          className="mt-4 h-11 rounded-xl"
          loading={cancel.isPending}
          onPress={() =>
            confirmAction(
              {
                title: 'Cancel deletion request?',
                message: 'Your account will not be deleted.',
                confirmLabel: 'Cancel request',
              },
              () => cancel.mutate(),
            )
          }
          accessibilityLabel="Cancel my deletion request"
        >
          <Text className="font-bold">Cancel my request</Text>
        </Button>
      </Card>
    );
  }

  if (request.status === 'APPROVED') {
    return (
      <Card className="gap-0 rounded-2xl p-4">
        <View className="flex-row items-center gap-2">
          <ShieldAlert size={18} color={colors.destructive} />
          <Text accessibilityRole="header" className="text-[15px] font-bold">
            Deletion in progress
          </Text>
        </View>
        <Text className="mt-2 text-[13px] leading-[19px] text-subtle">
          Your request from {formatDate(request.requestedAt)} has been approved and is being carried out. It can no
          longer be cancelled in the app. If this is a mistake, contact {LEGAL_ENTITY.contactEmail} straight away.
        </Text>
      </Card>
    );
  }

  return null;
}

export default function DeleteAccountScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { data: config } = useAuthConfig();
  const queryClient = useQueryClient();
  const codeLength = config?.otpLength ?? 6;

  const requestQuery = useQuery({ queryKey: queryKeys.deletionRequest, queryFn: () => api.getDeletionRequest() });
  const current = requestQuery.data ?? null;
  const inProgress = current?.status === 'PENDING' || current?.status === 'APPROVED';

  const [step, setStep] = useState<Step>('explain');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const sendCode = useMutation({
    mutationFn: () => api.sendDeletionCode(),
    onSuccess: (result) => {
      setCodeSent(true);
      setCode('');
      setDevCode(result.devCode ?? '');
      setCooldown(result.resendAfterSeconds || 60);
      setError(null);
    },
    onError: (caught) => setError(caught instanceof ApiError ? caught.message : 'Could not send the code. Try again.'),
  });

  const submit = useMutation({
    mutationFn: () => api.createDeletionRequest({ code, ...(reason.trim() ? { reason: reason.trim() } : {}) }),
    onSuccess: (created) => {
      queryClient.setQueryData(queryKeys.deletionRequest, created);
      toast.success('Request received', 'We emailed you a confirmation.');
      setStep('explain');
      setCode('');
      setReason('');
      setCodeSent(false);
    },
    onError: (caught) => {
      const message = caught instanceof ApiError ? caught.message : 'Could not submit. Check your connection and try again.';
      setError(message);
      // A wrong or expired code is fixed on the code step.
      if (caught instanceof ApiError && (caught.status === 400 || caught.status === 429)) setStep('verify');
      if (caught instanceof ApiError && caught.status === 409) void requestQuery.refetch();
    },
  });

  const go = (next: Step) => {
    haptics.selection();
    setError(null);
    setStep(next);
  };

  const stepIndex = STEPS.indexOf(step);

  const body = () => {
    if (requestQuery.isLoading) {
      return (
        <Card className="items-center gap-0 rounded-2xl p-6">
          <Text className="text-muted-foreground text-[13px]">Checking for an existing request...</Text>
        </Card>
      );
    }
    if (requestQuery.isError) {
      return <ErrorState error={requestQuery.error} onRetry={() => void requestQuery.refetch()} />;
    }
    if (current && inProgress) {
      return <RequestStatus request={current} onCancelled={() => setStep('explain')} />;
    }

    return (
      <>
        {current?.status === 'REJECTED' ? (
          <View className="border-notice-border bg-notice mb-3 rounded-2xl border p-3.5">
            <Text className="text-notice-foreground text-[13px] font-semibold">Your previous request was not completed</Text>
            {current.rejectionNote ? (
              <Text className="text-notice-foreground mt-1 text-[12.5px] leading-[18px]">{current.rejectionNote}</Text>
            ) : null}
            <Text className="text-notice-foreground mt-1 text-[12.5px] leading-[18px]">
              You can submit a new request below.
            </Text>
          </View>
        ) : null}

        {/* Progress */}
        <View className="mb-3 flex-row gap-1.5" accessibilityLabel={`Step ${stepIndex + 1} of ${STEPS.length}: ${STEP_LABEL[step]}`}>
          {STEPS.map((item, index) => (
            <View key={item} className={cn('h-1 flex-1 rounded-full', index <= stepIndex ? 'bg-destructive' : 'bg-secondary')} />
          ))}
        </View>
        <Text className="text-muted-foreground mb-2 text-[11px] font-bold tracking-[0.8px]">
          STEP {stepIndex + 1} OF {STEPS.length} - {STEP_LABEL[step].toUpperCase()}
        </Text>

        {step === 'explain' ? (
          <Card className="gap-0 rounded-2xl p-4">
            <Text accessibilityRole="header" className="text-[16px] font-bold">
              Delete your UniConnect account
            </Text>
            <Text className="mt-1.5 text-[13px] leading-[19px] text-subtle">
              We process requests within {DELETION_PROCESSING_DAYS} days. Your account keeps working until then and you
              can cancel at any time before processing starts. Once it is done, it cannot be undone.
            </Text>

            <Text className="mt-4 text-[13px] font-bold">What we delete</Text>
            <View className="mt-1.5 gap-1.5">
              {DELETED.map((item) => (
                <Bullet key={item} tone="destructive">
                  {item}
                </Bullet>
              ))}
            </View>

            <Text className="mt-4 text-[13px] font-bold">What we keep, and why</Text>
            <View className="mt-1.5 gap-1.5">
              {RETAINED.map((item) => (
                <Bullet key={item} tone="muted">
                  {item}
                </Bullet>
              ))}
            </View>

            <Pressable
              onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'privacy' } })}
              accessibilityRole="link"
              className="mt-3 min-h-[36px] justify-center"
            >
              <Text className="text-brand text-[12.5px] font-semibold">Read the Privacy Policy</Text>
            </Pressable>

            <Text className="text-muted-foreground mt-2 text-[12px] leading-[17px]">
              Want to keep your posts? Save anything you need before you continue - we cannot recover deleted content.
            </Text>

            <Button variant="destructive" className="mt-4 h-11 rounded-xl" onPress={() => go('verify')}>
              <Text className="font-bold">Continue</Text>
            </Button>
          </Card>
        ) : null}

        {step === 'verify' ? (
          <Card className="gap-0 rounded-2xl p-4">
            <View className="flex-row items-center gap-2">
              <MailCheck size={18} color={colors.brand} />
              <Text accessibilityRole="header" className="text-[16px] font-bold">
                Confirm it is you
              </Text>
            </View>
            <Text className="mt-1.5 text-[13px] leading-[19px] text-subtle">
              We will email a {codeLength}-digit code to {user?.email}. Only someone with access to that inbox can
              request deletion.
            </Text>

            {codeSent ? (
              <>
                <Input
                  className="bg-background mt-4 h-12 rounded-xl text-center text-[20px] tracking-[6px]"
                  value={code}
                  onChangeText={(value) => {
                    setCode(value.replace(/\D/g, '').slice(0, codeLength));
                    setError(null);
                  }}
                  keyboardType="number-pad"
                  textContentType="oneTimeCode"
                  autoComplete="one-time-code"
                  maxLength={codeLength}
                  placeholder={'•'.repeat(codeLength)}
                  accessibilityLabel="Confirmation code"
                />
                {devCode ? (
                  <Pressable onPress={() => setCode(devCode)} className="bg-notice mt-2 rounded-xl p-2.5" accessibilityRole="button">
                    <Text className="text-notice-foreground text-center text-[12px]">
                      Development build - tap to use code {devCode}
                    </Text>
                  </Pressable>
                ) : null}
                <Button
                  className="mt-4 h-11 rounded-xl"
                  disabled={code.length !== codeLength}
                  onPress={() => go('reason')}
                >
                  <Text className="font-bold">Continue</Text>
                </Button>
                <Button
                  variant="ghost"
                  className="mt-1"
                  disabled={cooldown > 0 || sendCode.isPending}
                  onPress={() => sendCode.mutate()}
                >
                  <Text className="text-muted-foreground text-[13px] font-semibold">
                    {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
                  </Text>
                </Button>
              </>
            ) : (
              <Button className="mt-4 h-11 rounded-xl" loading={sendCode.isPending} onPress={() => sendCode.mutate()}>
                <Text className="font-bold">Email me a code</Text>
              </Button>
            )}
            <Button variant="ghost" className="mt-1" onPress={() => go('explain')}>
              <Text className="text-muted-foreground text-[13px]">Back</Text>
            </Button>
          </Card>
        ) : null}

        {step === 'reason' ? (
          <Card className="gap-0 rounded-2xl p-4">
            <Text accessibilityRole="header" className="text-[16px] font-bold">
              Why are you leaving?
            </Text>
            <Text className="mt-1.5 text-[13px] leading-[19px] text-subtle">Optional - it helps us improve.</Text>
            <View className="mt-3 flex-row flex-wrap gap-2">
              {REASONS.map((item) => {
                const selected = reason === item;
                return (
                  <Pressable
                    key={item}
                    onPress={() => {
                      haptics.selection();
                      setReason(selected ? '' : item);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    className="border-border min-h-[36px] justify-center rounded-full border px-3"
                    style={selected ? { backgroundColor: colors.brandSoft, borderColor: colors.brand } : undefined}
                  >
                    <Text className="text-[12.5px] font-medium">{item}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Textarea
              className="mt-3"
              value={reason}
              onChangeText={(value) => setReason(value.slice(0, 500))}
              placeholder="Or tell us in your own words"
              numberOfLines={4}
              accessibilityLabel="Reason for deleting your account"
            />
            <Text className="text-muted-foreground mt-1 text-right text-[11px]">{reason.length}/500</Text>
            <Button className="mt-3 h-11 rounded-xl" onPress={() => go('confirm')}>
              <Text className="font-bold">{reason.trim() ? 'Continue' : 'Skip'}</Text>
            </Button>
            <Button variant="ghost" className="mt-1" onPress={() => go('verify')}>
              <Text className="text-muted-foreground text-[13px]">Back</Text>
            </Button>
          </Card>
        ) : null}

        {step === 'confirm' ? (
          <Card className="gap-0 rounded-2xl p-4">
            <View className="flex-row items-center gap-2">
              <TriangleAlert size={18} color={colors.destructive} />
              <Text accessibilityRole="header" className="text-[16px] font-bold">
                Request account deletion?
              </Text>
            </View>
            <Text className="mt-1.5 text-[13px] leading-[19px] text-subtle">
              Your account {user?.email} and everything listed earlier will be permanently deleted within{' '}
              {DELETION_PROCESSING_DAYS} days. You can cancel until processing starts.
            </Text>
            {reason.trim() ? <Text className="text-muted-foreground mt-2 text-[12px]">Reason: {reason.trim()}</Text> : null}
            <Button
              variant="destructive"
              className="mt-4 h-11 rounded-xl"
              loading={submit.isPending}
              onPress={() =>
                confirmAction(
                  {
                    title: 'Delete my account',
                    message: 'Submit your account deletion request now?',
                    confirmLabel: 'Submit request',
                    destructive: true,
                  },
                  () => submit.mutate(),
                )
              }
              accessibilityLabel="Submit account deletion request"
            >
              <Trash2 size={16} color={colors.destructiveForeground} />
              <Text className="font-bold">Delete my account</Text>
            </Button>
            <Button variant="ghost" className="mt-1" onPress={() => go('reason')} disabled={submit.isPending}>
              <Text className="text-muted-foreground text-[13px]">Back</Text>
            </Button>
          </Card>
        ) : null}
      </>
    );
  };

  return (
    <SafeAreaView className="bg-background flex-1">
      <KeyboardAvoidingWrapper>
        <ScreenHeader title="Delete my account" onBack={() => router.back()} titleClassName="text-secondary-foreground text-lg" />
        <KeyboardAwareScrollView contentContainerClassName="p-4 pb-12" showsVerticalScrollIndicator={false}>
          {current?.status === 'CANCELLED' && step === 'explain' ? (
            <View className="mb-3 flex-row items-center gap-2">
              <CircleCheck size={16} color={colors.success} />
              <Text className="text-muted-foreground text-[12.5px]">
                Your last request was cancelled on {formatDate(current.cancelledAt ?? current.requestedAt)}.
              </Text>
            </View>
          ) : null}
          {body()}
          {error ? (
            <Text className="text-destructive mt-3 text-[12.5px]" accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
        </KeyboardAwareScrollView>
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}
