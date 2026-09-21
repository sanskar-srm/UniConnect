import { useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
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
import { FilterChip } from '../components/FilterChip';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { TagPill } from '../components/TagPill';
import { COLORS, FONTS } from '../constants/theme';
import { useCreatePost } from '../hooks/useFeed';
import { useCategories } from '../hooks/useMeta';
import { ApiError } from '../lib/api';
import { categoryLabel } from '../lib/format';
import type { PostCategory } from '../types';

const MAX_CONTENT = 5000;
const MAX_TAGS = 8;

export default function CreatePostScreen() {
  const router = useRouter();
  const { data: categories } = useCategories();
  const createPost = useCreatePost();

  const [category, setCategory] = useState<PostCategory>('GENERAL');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tagDraft, setTagDraft] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const addTag = () => {
    const tag = tagDraft.trim().replace(/^#/, '');
    if (!tag || tags.includes(tag) || tags.length >= MAX_TAGS) {
      setTagDraft('');
      return;
    }
    setTags([...tags, tag.slice(0, 32)]);
    setTagDraft('');
  };

  const submit = async () => {
    if (!content.trim()) {
      setError('Write something before posting.');
      return;
    }

    setError(null);

    try {
      await createPost.mutateAsync({
        category,
        ...(title.trim() ? { title: title.trim() } : {}),
        content: content.trim(),
        ...(tags.length > 0 ? { tags } : {}),
      });
      router.back();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not publish the post.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <X size={20} color={COLORS.primaryDark} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>New post</Text>

        <TouchableOpacity
          onPress={submit}
          disabled={createPost.isPending || !content.trim()}
          style={[
            styles.publishBtn,
            (createPost.isPending || !content.trim()) && styles.publishBtnDisabled,
          ]}
          activeOpacity={0.85}
        >
          {createPost.isPending ? (
            <ActivityIndicator size="small" color={COLORS.whiteText} />
          ) : (
            <Text style={styles.publishText}>Post</Text>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingWrapper>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Category</Text>
          <View style={styles.categoryWrap}>
            {(categories ?? []).map((item) => (
              <View key={item} style={styles.chipSpacing}>
                <FilterChip
                  label={categoryLabel(item)}
                  isActive={category === item}
                  onPress={() => setCategory(item)}
                />
              </View>
            ))}
          </View>

          <Text style={styles.label}>Title (optional)</Text>
          <TextInput
            style={styles.titleInput}
            placeholder="Give your post a headline"
            placeholderTextColor={COLORS.mutedText}
            value={title}
            onChangeText={setTitle}
            maxLength={160}
          />

          <Text style={styles.label}>Post</Text>
          <TextInput
            style={styles.contentInput}
            placeholder="Ask a doubt, share a resource, announce something..."
            placeholderTextColor={COLORS.mutedText}
            value={content}
            onChangeText={setContent}
            multiline
            textAlignVertical="top"
            maxLength={MAX_CONTENT}
          />
          <Text style={styles.counter}>
            {content.length} / {MAX_CONTENT}
          </Text>

          <Text style={styles.label}>Tags ({tags.length}/{MAX_TAGS})</Text>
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
                <TagPill
                  key={tag}
                  label={tag}
                  onRemove={() => setTags(tags.filter((item) => item !== tag))}
                />
              ))}
            </View>
          )}

          {error && <Text style={styles.errorText}>{error}</Text>}

          <Text style={styles.footerNote}>
            Text and category only for now - image and file uploads are not part of this build.
          </Text>
        </ScrollView>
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
  counter: { fontSize: 11, color: COLORS.mutedText, textAlign: 'right', marginTop: 5 },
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
  errorText: { fontSize: 12, color: '#B23A3A', marginTop: 14 },
  footerNote: {
    fontSize: 11,
    color: COLORS.mutedText,
    marginTop: 22,
    lineHeight: 16,
  },
});
