import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, X } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Text } from '@/components/ui/text';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { ScreenHeader } from '../components/ScreenHeader';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { KeyboardAwareScrollView } from '../components/KeyboardAwareScrollView';
import { PostCardSkeleton } from '../components/PostSkeletons';
import { ErrorState } from '../components/StateViews';
import { usePost } from '../hooks/useComments';
import { useRequestToJoin } from '../hooks/useFeed';
import { ApiError } from '../lib/api';
import { useTheme } from '../theme';

const MAX_MESSAGE = 500;
const MAX_SKILLS = 10;

function FieldLabel({ children }: { children: React.ReactNode }) {
  return <Label className="mb-2 mt-[18px] text-xs font-bold tracking-[0.3px] text-subtle">{children}</Label>;
}

/**
 * "I have these skills" / "Request to join" for a teammate call or hackathon team: a short
 * message plus the skills you bring. The author sees it in the post's request list; nothing
 * private (email, phone) is shared - once accepted, you can message each other in the app.
 */
export default function JoinRequestScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const postQuery = usePost(postId);
  const send = useRequestToJoin();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  const [message, setMessage] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [extraDraft, setExtraDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const post = postQuery.data;
  const wanted = post?.details?.skills ?? [];
  const extras = picked.filter((skill) => !wanted.includes(skill));
  const hackathon = post?.type === 'HACKATHON';

  const toggle = (skill: string) => {
    setError(null);
    setPicked((current) =>
      current.includes(skill)
        ? current.filter((item) => item !== skill)
        : current.length >= MAX_SKILLS
          ? current
          : [...current, skill],
    );
  };

  const addExtra = () => {
    const skill = extraDraft.trim().slice(0, 32);
    setExtraDraft('');
    if (!skill || picked.some((item) => item.toLowerCase() === skill.toLowerCase())) return;
    if (picked.length >= MAX_SKILLS) return;
    setPicked((current) => [...current, skill]);
  };

  const submit = async () => {
    if (!postId || send.isPending) return;
    if (!message.trim()) {
      setError('Write a short message to the author.');
      return;
    }
    try {
      await send.mutateAsync({ postId, message: message.trim(), skills: picked });
      leave();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not send the request.');
    }
  };

  const chip = (on: boolean) =>
    cn(
      'min-h-[34px] flex-row items-center gap-1.5 rounded-full border px-3 py-1.5 active:opacity-80',
      on ? 'bg-unilearn border-unilearn' : 'bg-unilearn-soft border-unilearn-border',
    );

  return (
    <SafeAreaView className="bg-background flex-1">
      <ScreenHeader
        title={hackathon ? 'Request to join' : 'I have these skills'}
        onBack={leave}
        backIcon="close"
        right={
          <Button
            variant="unilearn"
            size="sm"
            onPress={() => void submit()}
            disabled={!message.trim()}
            loading={send.isPending}
            accessibilityLabel="Send request"
            className="h-9 min-w-[72px] rounded-full px-4"
          >
            <Text className="text-[13px] font-bold">Send</Text>
          </Button>
        }
      />

      <KeyboardAvoidingWrapper isModal>
        {postQuery.isLoading ? (
          <View className="p-4">
            <PostCardSkeleton kind="team" />
          </View>
        ) : postQuery.isError || !post ? (
          <ErrorState error={postQuery.error} onRetry={() => void postQuery.refetch()} />
        ) : (
          <KeyboardAwareScrollView contentContainerClassName="p-4 pb-[60px]">
            <Text className="text-base font-bold">{post.title}</Text>
            <Text className="text-muted-foreground mt-1 text-xs" numberOfLines={2}>
              {post.author ? `by ${post.author.fullName}` : ''}
              {post.department ? ` • ${post.department.name}` : ''}
            </Text>

            <FieldLabel>Your message</FieldLabel>
            <Textarea
              className="bg-card min-h-[120px] rounded-xl p-3.5 text-sm leading-5"
              placeholder={
                hackathon
                  ? 'Say what you would bring to the team, and how to reach you in the app.'
                  : 'Say which part you can take on and what you have built before.'
              }
              placeholderTextColor={colors.mutedForeground}
              value={message}
              onChangeText={(text) => {
                setMessage(text);
                setError(null);
              }}
              maxLength={MAX_MESSAGE}
            />
            <Text className="text-muted-foreground mt-1 text-right text-[11px]">
              {message.length} / {MAX_MESSAGE}
            </Text>

            <FieldLabel>
              Skills you have ({picked.length}/{MAX_SKILLS})
            </FieldLabel>
            {wanted.length > 0 ? (
              <View className="mb-2.5 flex-row flex-wrap gap-2">
                {wanted.map((skill) => {
                  const on = picked.includes(skill);
                  return (
                    <Pressable
                      key={skill}
                      className={chip(on)}
                      onPress={() => toggle(skill)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                    >
                      {on ? <Check size={13} color={colors.onAccent} /> : null}
                      <Text className={cn('text-[12.5px] font-semibold', on ? 'text-on-accent' : 'text-unilearn')}>
                        {skill}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            {extras.length > 0 ? (
              <View className="mb-2.5 flex-row flex-wrap gap-2">
                {extras.map((skill) => (
                  <Pressable
                    key={skill}
                    className={chip(true)}
                    onPress={() => toggle(skill)}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${skill}`}
                  >
                    <Text className="text-on-accent text-[12.5px] font-semibold">{skill}</Text>
                    <X size={12} color={colors.onAccent} />
                  </Pressable>
                ))}
              </View>
            ) : null}
            <Input
              className="bg-card h-11 rounded-xl px-3.5 text-[13px] sm:h-11"
              placeholder="Add another skill and press enter"
              placeholderTextColor={colors.mutedForeground}
              value={extraDraft}
              onChangeText={setExtraDraft}
              onSubmitEditing={addExtra}
              returnKeyType="done"
              maxLength={32}
            />

            {error ? <Text className="text-destructive mt-3.5 text-xs">{error}</Text> : null}
            <Text className="text-muted-foreground mt-5 text-[11.5px] leading-4">
              Only the author sees your request. Your email and phone are never shared - if they accept, you can
              message each other here.
            </Text>
          </KeyboardAwareScrollView>
        )}
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}
