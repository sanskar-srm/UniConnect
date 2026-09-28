import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, X } from 'lucide-react-native';
import React, { useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { KeyboardAwareScrollView } from '../components/KeyboardAwareScrollView';
import { PostCardSkeleton } from '../components/PostSkeletons';
import { ErrorState } from '../components/StateViews';
import { COLORS, FONTS } from '../constants/theme';
import { usePost } from '../hooks/useComments';
import { useRequestToJoin } from '../hooks/useFeed';
import { ApiError } from '../lib/api';

const MAX_MESSAGE = 500;
const MAX_SKILLS = 10;

/**
 * "I have these skills" / "Request to join" for a teammate call or hackathon team: a short
 * message plus the skills you bring. The author sees it in the post's request list; nothing
 * private (email, phone) is shared - once accepted, you can message each other in the app.
 */
export default function JoinRequestScreen() {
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

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={leave} style={styles.iconBtn} accessibilityRole="button" accessibilityLabel="Close">
          <X size={20} color={COLORS.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{hackathon ? 'Request to join' : 'I have these skills'}</Text>
        <TouchableOpacity
          onPress={() => void submit()}
          disabled={send.isPending || !message.trim()}
          style={[styles.sendBtn, (send.isPending || !message.trim()) && styles.disabled]}
          accessibilityRole="button"
          accessibilityLabel="Send request"
        >
          {send.isPending ? <ActivityIndicator size="small" color={COLORS.whiteText} /> : <Text style={styles.sendText}>Send</Text>}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingWrapper>
        {postQuery.isLoading ? (
          <View style={styles.scroll}>
            <PostCardSkeleton kind="team" />
          </View>
        ) : postQuery.isError || !post ? (
          <ErrorState error={postQuery.error} onRetry={() => void postQuery.refetch()} />
        ) : (
          <KeyboardAwareScrollView contentContainerStyle={styles.scroll}>
            <Text style={styles.postTitle}>{post.title}</Text>
            <Text style={styles.postMeta} numberOfLines={2}>
              {post.author ? `by ${post.author.fullName}` : ''}
              {post.department ? ` • ${post.department.name}` : ''}
            </Text>

            <Text style={styles.label}>Your message</Text>
            <TextInput
              style={styles.messageInput}
              placeholder={
                hackathon
                  ? 'Say what you would bring to the team, and how to reach you in the app.'
                  : 'Say which part you can take on and what you have built before.'
              }
              placeholderTextColor={COLORS.mutedText}
              value={message}
              onChangeText={(text) => {
                setMessage(text);
                setError(null);
              }}
              multiline
              textAlignVertical="top"
              maxLength={MAX_MESSAGE}
            />
            <Text style={styles.counter}>
              {message.length} / {MAX_MESSAGE}
            </Text>

            <Text style={styles.label}>Skills you have ({picked.length}/{MAX_SKILLS})</Text>
            {wanted.length > 0 ? (
              <View style={styles.chips}>
                {wanted.map((skill) => {
                  const on = picked.includes(skill);
                  return (
                    <TouchableOpacity
                      key={skill}
                      style={[styles.chip, on && styles.chipOn]}
                      onPress={() => toggle(skill)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                    >
                      {on ? <Check size={13} color={COLORS.whiteText} /> : null}
                      <Text style={[styles.chipText, on && styles.chipTextOn]}>{skill}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}
            {extras.length > 0 ? (
              <View style={styles.chips}>
                {extras.map((skill) => (
                  <TouchableOpacity
                    key={skill}
                    style={[styles.chip, styles.chipOn]}
                    onPress={() => toggle(skill)}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${skill}`}
                  >
                    <Text style={[styles.chipText, styles.chipTextOn]}>{skill}</Text>
                    <X size={12} color={COLORS.whiteText} />
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}
            <TextInput
              style={styles.extraInput}
              placeholder="Add another skill and press enter"
              placeholderTextColor={COLORS.mutedText}
              value={extraDraft}
              onChangeText={setExtraDraft}
              onSubmitEditing={addExtra}
              returnKeyType="done"
              maxLength={32}
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Text style={styles.note}>
              Only the author sees your request. Your email and phone are never shared - if they accept, you can
              message each other here.
            </Text>
          </KeyboardAwareScrollView>
        )}
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF7F2' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.lightBeige,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderBeige,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 15, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  sendBtn: {
    backgroundColor: COLORS.unilearn,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    minWidth: 72,
    alignItems: 'center',
  },
  disabled: { opacity: 0.45 },
  sendText: { color: COLORS.whiteText, fontWeight: FONTS.bold as any, fontSize: 13 },
  scroll: { padding: 16, paddingBottom: 60 },
  postTitle: { fontSize: 16, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  postMeta: { fontSize: 12, color: COLORS.mutedText, marginTop: 3 },
  label: {
    fontSize: 12,
    fontWeight: FONTS.bold as any,
    color: COLORS.secondaryText,
    marginBottom: 8,
    marginTop: 18,
    letterSpacing: 0.3,
  },
  messageInput: {
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    color: COLORS.darkText,
    minHeight: 120,
    lineHeight: 20,
  },
  counter: { fontSize: 11, color: COLORS.mutedText, textAlign: 'right', marginTop: 5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: COLORS.unilearnBorder,
    backgroundColor: COLORS.unilearnSoft,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
    minHeight: 34,
  },
  chipOn: { backgroundColor: COLORS.unilearn, borderColor: COLORS.unilearn },
  chipText: { fontSize: 12.5, fontWeight: FONTS.semibold as any, color: COLORS.unilearn },
  chipTextOn: { color: COLORS.whiteText },
  extraInput: {
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
    fontSize: 13,
    color: COLORS.darkText,
  },
  error: { fontSize: 12, color: COLORS.errorRed, marginTop: 14 },
  note: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 20, lineHeight: 16 },
});
