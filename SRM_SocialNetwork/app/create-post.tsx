import { useRouter } from 'expo-router';
import { ChartNoAxesColumn, CircleCheck, FileText, ListChecks, Megaphone, Plus, X } from 'lucide-react-native';
import React, { useRef, useState } from 'react';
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
import { FilterChip } from '../components/FilterChip';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { KeyboardAwareScrollView } from '../components/KeyboardAwareScrollView';
import { TagPill } from '../components/TagPill';
import { COLORS, FONTS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useCreatePost } from '../hooks/useFeed';
import { useCategories } from '../hooks/useMeta';
import { ApiError } from '../lib/api';
import { audienceLabel, categoryLabel } from '../lib/format';
import type { AnnouncementAudience, CreatePostInput, PostCategory, PostType } from '../types';

const MAX_CONTENT = 5000;
const MAX_QUESTION = 500;
const MAX_OPTION = 200;
const MIN_OPTIONS = 2;
const MAX_OPTIONS = 10;
const MAX_TAGS = 8;

interface OptionDraft {
  key: number;
  text: string;
}

const TYPE_META: Record<PostType, { label: string; icon: React.ComponentType<{ size: number; color: string }> }> = {
  POST: { label: 'Post', icon: FileText },
  POLL: { label: 'Poll', icon: ChartNoAxesColumn },
  QUIZ: { label: 'MCQ Quiz', icon: ListChecks },
  ANNOUNCEMENT: { label: 'Announcement', icon: Megaphone },
};

/** Why an error happened, in the words the server used for the first failing field. */
function describeError(caught: unknown, fallback: string): string {
  if (!(caught instanceof ApiError)) return fallback;
  const details = caught.details as { message?: string }[] | undefined;
  return Array.isArray(details) && details[0]?.message ? details[0].message : caught.message;
}

export default function CreatePostScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { data: categories } = useCategories();
  const createPost = useCreatePost();
  // Opened from a deep link or a web reload there is no screen to go back to.
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  // Announcements are a faculty tool; the server refuses them from anyone else.
  const canAnnounce = user?.role === 'FACULTY' && user.verificationStatus === 'VERIFIED_FACULTY';
  const types: PostType[] = canAnnounce ? ['POST', 'POLL', 'QUIZ', 'ANNOUNCEMENT'] : ['POST', 'POLL', 'QUIZ'];

  const [type, setType] = useState<PostType>('POST');
  const [category, setCategory] = useState<PostCategory>('GENERAL');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const nextKey = useRef(2);
  const [options, setOptions] = useState<OptionDraft[]>([
    { key: 0, text: '' },
    { key: 1, text: '' },
  ]);
  const [correctKey, setCorrectKey] = useState<number | null>(null);
  const [audience, setAudience] = useState<AnnouncementAudience>('ALL');
  const [tagDraft, setTagDraft] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const hasChoices = type === 'POLL' || type === 'QUIZ';
  const department = user?.department ?? null;

  const addTag = () => {
    const tag = tagDraft.trim().replace(/^#/, '');
    if (!tag || tags.includes(tag) || tags.length >= MAX_TAGS) {
      setTagDraft('');
      return;
    }
    setTags([...tags, tag.slice(0, 32)]);
    setTagDraft('');
  };

  const setOptionText = (key: number, text: string) => {
    setOptions((previous) => previous.map((option) => (option.key === key ? { ...option, text } : option)));
    setError(null);
  };

  const addOption = () => {
    if (options.length >= MAX_OPTIONS) return;
    setOptions((previous) => [...previous, { key: nextKey.current++, text: '' }]);
  };

  const removeOption = (key: number) => {
    if (options.length <= MIN_OPTIONS) return;
    setOptions((previous) => previous.filter((option) => option.key !== key));
    if (correctKey === key) setCorrectKey(null);
  };

  /** Mirrors the server's rules (Backend/src/schemas/post.schema.ts); the server re-checks. */
  const validate = (): string | null => {
    const text = content.trim();
    if (!text) return hasChoices ? 'Write the question.' : 'Write something before posting.';
    if (hasChoices) {
      if (text.length > MAX_QUESTION) return `Keep the question under ${MAX_QUESTION} characters.`;
      const trimmed = options.map((option) => option.text.trim());
      if (trimmed.some((option) => !option)) return 'Fill in every option, or remove the empty ones.';
      if (trimmed.length < MIN_OPTIONS) return `Add at least ${MIN_OPTIONS} options.`;
      if (new Set(trimmed.map((option) => option.toLowerCase())).size !== trimmed.length) {
        return 'Each option must be different.';
      }
      if (type === 'QUIZ' && (correctKey === null || !options.some((option) => option.key === correctKey))) {
        return 'Mark which option is correct.';
      }
    }
    if (type === 'ANNOUNCEMENT' && audience === 'DEPARTMENT' && !department) {
      return 'Add your department to your profile to post to department students.';
    }
    return null;
  };

  const submit = async () => {
    if (createPost.isPending) return;
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);

    const common = {
      category,
      content: content.trim(),
      ...(title.trim() && !hasChoices ? { title: title.trim() } : {}),
      ...(tags.length > 0 ? { tags } : {}),
    };
    const optionTexts = options.map((option) => option.text.trim());
    const input: CreatePostInput =
      type === 'POLL'
        ? { type, ...common, options: optionTexts }
        : type === 'QUIZ'
          ? {
              type,
              ...common,
              options: optionTexts,
              correctOptionIndex: options.findIndex((option) => option.key === correctKey),
            }
          : type === 'ANNOUNCEMENT'
            ? { type, ...common, audience }
            : { type: 'POST', ...common };

    try {
      await createPost.mutateAsync(input);
      leave();
    } catch (caught) {
      setError(describeError(caught, 'Could not publish the post.'));
    }
  };

  const ready = content.trim().length > 0 && !createPost.isPending;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={leave}
          style={styles.iconBtn}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <X size={20} color={COLORS.primaryDark} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>New {TYPE_META[type].label.toLowerCase()}</Text>

        <TouchableOpacity
          onPress={() => void submit()}
          disabled={!ready}
          style={[styles.publishBtn, !ready && styles.publishBtnDisabled]}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Publish"
        >
          {createPost.isPending ? (
            <ActivityIndicator size="small" color={COLORS.whiteText} />
          ) : (
            <Text style={styles.publishText}>Post</Text>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingWrapper>
        <KeyboardAwareScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.label}>Type</Text>
          <View style={styles.typeRow}>
            {types.map((item) => {
              const Icon = TYPE_META[item].icon;
              const active = type === item;
              return (
                <TouchableOpacity
                  key={item}
                  style={[
                    styles.typeBtn,
                    active && styles.typeBtnActive,
                    item === 'ANNOUNCEMENT' && active && styles.typeBtnAnnouncement,
                  ]}
                  onPress={() => {
                    setType(item);
                    setError(null);
                  }}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Icon size={16} color={active ? COLORS.whiteText : COLORS.primaryBrown} />
                  <Text style={[styles.typeText, active && styles.typeTextActive]}>{TYPE_META[item].label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {type === 'ANNOUNCEMENT' ? (
            <>
              <Text style={styles.label}>Audience</Text>
              <View style={styles.audienceRow}>
                {(['ALL', 'DEPARTMENT'] as const).map((item) => {
                  const active = audience === item;
                  const unavailable = item === 'DEPARTMENT' && !department;
                  return (
                    <TouchableOpacity
                      key={item}
                      style={[styles.audienceCard, active && styles.audienceCardActive, unavailable && styles.disabled]}
                      onPress={() => !unavailable && setAudience(item)}
                      disabled={unavailable}
                      activeOpacity={0.85}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: active, disabled: unavailable }}
                    >
                      <Text style={[styles.audienceTitle, active && styles.audienceTitleActive]}>
                        {item === 'ALL' ? 'All' : 'Department students'}
                      </Text>
                      <Text style={styles.audienceHint}>
                        {item === 'ALL'
                          ? 'Everyone at your university is notified'
                          : department
                            ? `Only ${audienceLabel('DEPARTMENT', department.name ?? department.shortName)} are notified`
                            : 'Add a department to your profile first'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          ) : null}

          <Text style={styles.label}>Category</Text>
          <View style={styles.categoryWrap}>
            {(categories ?? []).map((item) => (
              <View key={item} style={styles.chipSpacing}>
                <FilterChip label={categoryLabel(item)} isActive={category === item} onPress={() => setCategory(item)} />
              </View>
            ))}
          </View>

          {!hasChoices ? (
            <>
              <Text style={styles.label}>Title (optional)</Text>
              <TextInput
                style={styles.titleInput}
                placeholder={type === 'ANNOUNCEMENT' ? 'e.g. Lab moved to Friday' : 'Give your post a headline'}
                placeholderTextColor={COLORS.mutedText}
                value={title}
                onChangeText={setTitle}
                maxLength={160}
              />
            </>
          ) : null}

          <Text style={styles.label}>{hasChoices ? 'Question' : type === 'ANNOUNCEMENT' ? 'Announcement' : 'Post'}</Text>
          <TextInput
            style={[styles.contentInput, hasChoices && styles.questionInput]}
            placeholder={
              type === 'POLL'
                ? 'What do you want to ask?'
                : type === 'QUIZ'
                  ? 'Write the quiz question'
                  : type === 'ANNOUNCEMENT'
                    ? 'What should your audience know?'
                    : 'Ask a doubt, share a resource, announce something...'
            }
            placeholderTextColor={COLORS.mutedText}
            value={content}
            onChangeText={(text) => {
              setContent(text);
              setError(null);
            }}
            multiline
            textAlignVertical="top"
            maxLength={hasChoices ? MAX_QUESTION : MAX_CONTENT}
          />
          <Text style={styles.counter}>
            {content.length} / {hasChoices ? MAX_QUESTION : MAX_CONTENT}
          </Text>

          {hasChoices ? (
            <>
              <Text style={styles.label}>
                Options ({options.length}/{MAX_OPTIONS})
                {type === 'QUIZ' ? ' - tap the circle to mark the correct one' : ''}
              </Text>
              {options.map((option, index) => {
                const isCorrect = type === 'QUIZ' && correctKey === option.key;
                return (
                  <View key={option.key} style={styles.optionRow}>
                    {type === 'QUIZ' ? (
                      <TouchableOpacity
                        onPress={() => {
                          setCorrectKey(option.key);
                          setError(null);
                        }}
                        style={styles.correctToggle}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: isCorrect }}
                        accessibilityLabel={`Mark option ${index + 1} as correct`}
                        hitSlop={8}
                      >
                        {isCorrect ? (
                          <CircleCheck size={22} color={COLORS.successGreen} />
                        ) : (
                          <View style={styles.emptyCircle} />
                        )}
                      </TouchableOpacity>
                    ) : null}
                    <TextInput
                      style={[styles.optionInput, isCorrect && styles.optionInputCorrect]}
                      placeholder={`Option ${index + 1}`}
                      placeholderTextColor={COLORS.mutedText}
                      value={option.text}
                      onChangeText={(text) => setOptionText(option.key, text)}
                      maxLength={MAX_OPTION}
                      returnKeyType="done"
                    />
                    {options.length > MIN_OPTIONS ? (
                      <TouchableOpacity
                        onPress={() => removeOption(option.key)}
                        style={styles.removeOption}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove option ${index + 1}`}
                        hitSlop={8}
                      >
                        <X size={16} color={COLORS.mutedText} />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                );
              })}
              {options.length < MAX_OPTIONS ? (
                <TouchableOpacity style={styles.addOption} onPress={addOption} accessibilityRole="button">
                  <Plus size={15} color={COLORS.primaryBrown} />
                  <Text style={styles.addOptionText}>Add option</Text>
                </TouchableOpacity>
              ) : null}
              <Text style={styles.hint}>
                {type === 'POLL'
                  ? 'Everyone can vote once. Results show after voting.'
                  : 'Everyone gets one attempt. The answer is revealed only after they submit.'}
              </Text>
            </>
          ) : null}

          <Text style={styles.label}>
            Tags ({tags.length}/{MAX_TAGS})
          </Text>
          <View style={styles.tagInputRow}>
            <TextInput
              style={styles.tagInput}
              placeholder="Add a tag and press enter"
              placeholderTextColor={COLORS.mutedText}
              value={tagDraft}
              onChangeText={setTagDraft}
              onSubmitEditing={addTag}
              autoCapitalize="none"
              returnKeyType="done"
              maxLength={32}
            />
          </View>

          {tags.length > 0 && (
            <View style={styles.tagsRow}>
              {tags.map((tag) => (
                <TagPill key={tag} label={tag} onRemove={() => setTags(tags.filter((item) => item !== tag))} />
              ))}
            </View>
          )}

          {error && <Text style={styles.errorText}>{error}</Text>}

          <Text style={styles.footerNote}>
            Text only for now - image and file uploads are not part of this build.
          </Text>
        </KeyboardAwareScrollView>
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
  publishBtn: {
    backgroundColor: COLORS.primaryBrown,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    minWidth: 72,
    alignItems: 'center',
  },
  publishBtnDisabled: { opacity: 0.45 },
  publishText: { color: COLORS.whiteText, fontWeight: FONTS.bold as any, fontSize: 13 },
  scroll: { padding: 16, paddingBottom: 60 },
  label: {
    fontSize: 12,
    fontWeight: FONTS.bold as any,
    color: COLORS.secondaryText,
    marginBottom: 8,
    marginTop: 14,
    letterSpacing: 0.3,
  },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  typeBtnActive: { backgroundColor: COLORS.primaryBrown, borderColor: COLORS.primaryDark },
  typeBtnAnnouncement: { backgroundColor: COLORS.facultyBlue, borderColor: COLORS.facultyBlue },
  typeText: { fontSize: 12.5, fontWeight: FONTS.bold as any, color: COLORS.primaryBrown },
  typeTextActive: { color: COLORS.whiteText },
  audienceRow: { gap: 8 },
  audienceCard: {
    borderWidth: 1.5,
    borderColor: COLORS.borderBeige,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    padding: 12,
  },
  audienceCardActive: { borderColor: COLORS.facultyBlue, backgroundColor: COLORS.facultyBlueSoft },
  audienceTitle: { fontSize: 13.5, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  audienceTitleActive: { color: COLORS.facultyBlue },
  audienceHint: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 2 },
  disabled: { opacity: 0.5 },
  categoryWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  chipSpacing: { marginBottom: 8 },
  titleInput: {
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    fontSize: 14,
    color: COLORS.darkText,
  },
  contentInput: {
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    color: COLORS.darkText,
    minHeight: 160,
    lineHeight: 20,
  },
  questionInput: { minHeight: 90 },
  counter: { fontSize: 11, color: COLORS.mutedText, textAlign: 'right', marginTop: 5 },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  correctToggle: { width: 26, alignItems: 'center' },
  emptyCircle: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: COLORS.borderBeige },
  optionInput: {
    flex: 1,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
    fontSize: 13.5,
    color: COLORS.darkText,
  },
  optionInputCorrect: { borderColor: `${COLORS.successGreen}90` },
  removeOption: { padding: 4 },
  addOption: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    backgroundColor: COLORS.lightBeige,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  addOptionText: { fontSize: 12.5, fontWeight: FONTS.bold as any, color: COLORS.primaryBrown },
  hint: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 8, lineHeight: 16 },
  tagInputRow: { flexDirection: 'row' },
  tagInput: {
    flex: 1,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
    fontSize: 13,
    color: COLORS.darkText,
  },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  errorText: { fontSize: 12, color: COLORS.errorRed, marginTop: 14 },
  footerNote: {
    fontSize: 11,
    color: COLORS.mutedText,
    marginTop: 22,
    lineHeight: 16,
  },
});
