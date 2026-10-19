import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { ScreenHeader } from '../components/ScreenHeader';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { SearchBar } from '../components/SearchBar';
import { UserSearchResults } from '../components/UserSearchResults';
import { useAddGroupMembers, useConversation, useCreateGroup } from '../hooks/useChat';
import { ApiError } from '../lib/api';
import { missingMessage } from '../lib/formErrors';
import { firstName } from '../lib/format';
import type { UserCard } from '../types';
import { useTheme } from '../theme';

const MIN_OTHER_MEMBERS = 2;
const MAX_GROUP_MEMBERS = 50;

/**
 * New group: name it, pick people, create. With a `conversationId` param the same picker
 * adds people to an existing group instead (owner only - the server enforces that).
 *
 * Create stays tappable while something is missing and says what it is (18 Oct 2026): a
 * greyed-out button with no explanation was the same dead end members hit on registration.
 */
export default function CreateGroupScreen() {
  const { colors } = useTheme();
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

  /** What the member still has to do, in the order the screen asks for it. */
  const missing = useMemo(() => {
    const todo: string[] = [];
    if (addMode) {
      if (selected.size === 0) return ['at least one person to add'];
      return todo;
    }
    if (!name.trim()) todo.push('a group name');
    const short = MIN_OTHER_MEMBERS - selected.size;
    if (short > 0) todo.push(`${short} more ${short === 1 ? 'person' : 'people'}`);
    return todo;
  }, [addMode, name, selected.size]);

  const submit = () => {
    if (pending) return;
    if (missing.length > 0) {
      setError(missingMessage(missing));
      return;
    }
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
    <SafeAreaView className="bg-background flex-1">
      <ScreenHeader
        title={addMode ? 'Add people' : 'New group'}
        onBack={() => router.back()}
        right={
          <Button
            size="sm"
            onPress={submit}
            disabled={pending}
            loading={pending}
            accessibilityLabel={addMode ? 'Add selected people' : 'Create group'}
            className="h-9 min-w-16 rounded-full px-3.5"
          >
            <Text className="text-[13px] font-bold">{addMode ? 'Add' : 'Create'}</Text>
          </Button>
        }
      />

      <KeyboardAvoidingWrapper isModal>
        <View className="px-4 pt-3.5">
          {!addMode && (
            <Input
              className="bg-card h-[46px] rounded-2xl px-3.5 text-sm font-semibold sm:h-[46px]"
              placeholder="Group name"
              placeholderTextColor={colors.mutedForeground}
              value={name}
              onChangeText={(text) => {
                setName(text);
                setError(null);
              }}
              maxLength={80}
            />
          )}

          <Text className="text-muted-foreground mb-2 mt-2.5 text-xs">
            {hint}
            {isFull ? ` • group limit is ${MAX_GROUP_MEMBERS}` : ''}
          </Text>

          {selected.size > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerClassName="gap-2 pb-2.5"
              keyboardShouldPersistTaps="handled"
            >
              {[...selected.values()].map((person) => (
                <Pressable
                  key={person.id}
                  className="bg-primary flex-row items-center gap-1.5 rounded-full px-3 py-1.5 active:opacity-80"
                  onPress={() => toggle(person)}
                  accessibilityLabel={`Remove ${person.fullName}`}
                >
                  <Text className="text-primary-foreground text-xs font-bold">{firstName(person.fullName)}</Text>
                  <X size={12} color={colors.primaryForeground} />
                </Pressable>
              ))}
            </ScrollView>
          )}

          {error && <Text className="text-destructive mb-2 text-xs">{error}</Text>}

          <SearchBar value={query} onChangeText={setQuery} placeholder="Search people to add..." />
        </View>

        <UserSearchResults
          query={query}
          onSelect={toggle}
          isDisabled={(person) => memberIds.has(person.id) || (isFull && !selected.has(person.id))}
          renderAccessory={(person) =>
            memberIds.has(person.id) ? (
              <Text className="text-muted-foreground text-[11px] font-semibold">In group</Text>
            ) : (
              <View
                className={cn(
                  'h-[22px] w-[22px] items-center justify-center rounded-full border-[1.5px]',
                  selected.has(person.id) ? 'bg-brand border-brand' : 'border-border',
                )}
              >
                {selected.has(person.id) && <Check size={13} color={colors.onAccent} />}
              </View>
            )
          }
          idleHint="Search for people to add."
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
        />
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}
