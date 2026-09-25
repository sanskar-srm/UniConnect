import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Check, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { SearchBar } from '../components/SearchBar';
import { UserSearchResults } from '../components/UserSearchResults';
import { COLORS, FONTS } from '../constants/theme';
import { useAddGroupMembers, useConversation, useCreateGroup } from '../hooks/useChat';
import { ApiError } from '../lib/api';
import { firstName } from '../lib/format';
import type { UserCard } from '../types';

const MIN_OTHER_MEMBERS = 2;
const MAX_GROUP_MEMBERS = 50;

/**
 * New group: name it, pick people, create. With a `conversationId` param the same picker
 * adds people to an existing group instead (owner only - the server enforces that).
 */
export default function CreateGroupScreen() {
  const router = useRouter();
  const { conversationId } = useLocalSearchParams<{ conversationId?: string }>();
  const addMode = Boolean(conversationId);

  const existing = useConversation(conversationId);
  const createGroup = useCreateGroup();
  const addMembers = useAddGroupMembers(conversationId ?? '');

  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Map<string, UserCard>>(new Map());
  const [error, setError] = useState<string | null>(null);

  const memberIds = useMemo(
    () => new Set(existing.data?.members.map((member) => member.user.id) ?? []),
    [existing.data],
  );
  const currentSize = addMode ? memberIds.size : 1;
  const isFull = currentSize + selected.size >= MAX_GROUP_MEMBERS;

  const toggle = (person: UserCard) => {
    setError(null);
    setSelected((previous) => {
      const next = new Map(previous);
      if (next.has(person.id)) next.delete(person.id);
      else if (currentSize + next.size < MAX_GROUP_MEMBERS) next.set(person.id, person);
      return next;
    });
  };

  const pending = createGroup.isPending || addMembers.isPending;
  const canSubmit = addMode
    ? selected.size > 0 && !pending
    : name.trim().length > 0 && selected.size >= MIN_OTHER_MEMBERS && !pending;

  const submit = () => {
    if (!canSubmit) return;
    setError(null);
    const ids = [...selected.keys()];
    const onError = (caught: Error) =>
      setError(caught instanceof ApiError ? caught.message : 'Something went wrong. Try again.');

    if (addMode) {
      addMembers.mutate(ids, { onSuccess: () => router.back(), onError });
    } else {
      createGroup.mutate(
        { name: name.trim(), memberIds: ids },
        {
          onSuccess: (group) => router.replace({ pathname: '/chat/[id]', params: { id: group.id } }),
          onError,
        },
      );
    }
  };

  const hint = addMode
    ? `${selected.size} selected`
    : selected.size < MIN_OTHER_MEMBERS
      ? `Pick at least ${MIN_OTHER_MEMBERS} people (${selected.size} selected)`
      : `${selected.size} selected`;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeft size={20} color={COLORS.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{addMode ? 'Add people' : 'New group'}</Text>
        <TouchableOpacity
          onPress={submit}
          disabled={!canSubmit}
          style={[styles.submitBtn, !canSubmit && styles.submitDisabled]}
          accessibilityRole="button"
          accessibilityLabel={addMode ? 'Add selected people' : 'Create group'}
        >
          {pending ? (
            <ActivityIndicator size="small" color={COLORS.whiteText} />
          ) : (
            <Text style={styles.submitText}>{addMode ? 'Add' : 'Create'}</Text>
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingWrapper>
        <View style={styles.form}>
          {!addMode && (
            <TextInput
              style={styles.nameInput}
              placeholder="Group name"
              placeholderTextColor={COLORS.mutedText}
              value={name}
              onChangeText={setName}
              maxLength={80}
            />
          )}

          <Text style={styles.hint}>
            {hint}
            {isFull ? ` • group limit is ${MAX_GROUP_MEMBERS}` : ''}
          </Text>

          {selected.size > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
              keyboardShouldPersistTaps="handled"
            >
              {[...selected.values()].map((person) => (
                <TouchableOpacity
                  key={person.id}
                  style={styles.chip}
                  onPress={() => toggle(person)}
                  accessibilityLabel={`Remove ${person.fullName}`}
                >
                  <Text style={styles.chipText}>{firstName(person.fullName)}</Text>
                  <X size={12} color={COLORS.whiteText} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}

          {error && <Text style={styles.errorText}>{error}</Text>}

          <SearchBar value={query} onChangeText={setQuery} placeholder="Search people to add..." />
        </View>

        <UserSearchResults
          query={query}
          onSelect={toggle}
          isDisabled={(person) => memberIds.has(person.id) || (isFull && !selected.has(person.id))}
          renderAccessory={(person) =>
            memberIds.has(person.id) ? (
              <Text style={styles.memberTag}>In group</Text>
            ) : (
              <View style={[styles.checkbox, selected.has(person.id) && styles.checkboxOn]}>
                {selected.has(person.id) && <Check size={13} color={COLORS.whiteText} />}
              </View>
            )
          }
          idleHint="Search for people to add."
          contentContainerStyle={styles.listContent}
        />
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
  headerTitle: { fontSize: 15, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  submitBtn: {
    minWidth: 64,
    height: 36,
    borderRadius: 18,
    paddingHorizontal: 14,
    backgroundColor: COLORS.primaryBrown,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitDisabled: { opacity: 0.4 },
  submitText: { color: COLORS.whiteText, fontWeight: FONTS.bold as any, fontSize: 13 },
  form: { paddingHorizontal: 16, paddingTop: 14 },
  nameInput: {
    height: 46,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 14,
    color: COLORS.darkText,
    fontWeight: FONTS.semibold as any,
  },
  hint: { fontSize: 12, color: COLORS.mutedText, marginTop: 10, marginBottom: 8 },
  chipsRow: { gap: 8, paddingBottom: 10 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primaryBrown,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: { color: COLORS.whiteText, fontSize: 12, fontWeight: FONTS.bold as any },
  errorText: { fontSize: 12, color: '#B23A3A', marginBottom: 8 },
  listContent: { paddingHorizontal: 16, paddingBottom: 40 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: COLORS.borderBeige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: COLORS.accentOrange, borderColor: COLORS.accentOrange },
  memberTag: { fontSize: 11, color: COLORS.mutedText, fontWeight: FONTS.semibold as any },
});
