import { useRouter } from 'expo-router';
import { ChevronRight, Inbox, MessageCircle, Plus, Search, Users } from 'lucide-react-native';
import { FlashList } from '@shopify/flash-list';
import React, { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Avatar } from '../../components/Avatar';
import { FacultyBadge } from '../../components/FacultyBadge';
import { FilterChip } from '../../components/FilterChip';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { ConversationListSkeleton, LoadMoreRowSkeleton } from '../../components/ListSkeletons';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import { useNavbarScroll } from '../../context/ScrollContext';
import { useConversations, useDeleteConversation, useMessageRequests } from '../../hooks/useChat';
import { useManualRefresh } from '../../hooks/useManualRefresh';
import { ApiError } from '../../lib/api';
import { toast } from '../../lib/toast';
import { confirmDeleteChat } from '../../components/confirmDeleteChat';
import { chatListTime, firstName, roleLabel } from '../../lib/format';
import type { ConversationSummary } from '../../types';
import { useTheme } from '../../theme';

const FILTERS = ['All', 'Direct', 'Groups', 'Unread'] as const;
type Filter = (typeof FILTERS)[number];

function displayName(chat: ConversationSummary): string {
  return chat.type === 'GROUP' ? (chat.name ?? 'Group') : (chat.otherUser?.fullName ?? 'Unknown user');
}

function CountBadge({ count }: { count: number }) {
  return (
    <Badge className="bg-brand min-w-[18px] border-transparent px-1.5 py-px">
      <Text className="text-[10px] font-bold text-on-accent">{count > 99 ? '99+' : count}</Text>
    </Badge>
  );
}

/** Memoized: refetches keep unchanged conversations by reference, so only changed rows re-render. */
const ChatRow = memo(function ChatRow({
  chat,
  myId,
  onOpen,
  onLongPress,
}: {
  chat: ConversationSummary;
  myId: string | undefined;
  onOpen: (chatId: string) => void;
  /** Long press: delete the chat (with a confirmation). */
  onLongPress: (chat: ConversationSummary) => void;
}) {
  const { colors } = useTheme();
  const isGroup = chat.type === 'GROUP';
  const unread = chat.unreadCount > 0;
  const last = chat.lastMessage;

  let preview = isGroup ? 'Group created - say hello!' : 'No messages yet';
  if (last) {
    const author = last.senderId === myId ? 'You' : isGroup ? firstName(last.senderName) : null;
    preview = author ? `${author}: ${last.content}` : last.content;
  }

  return (
    <Pressable
      className={cn(
        'bg-card active:bg-secondary/60 mb-2.5 flex-row items-center rounded-2xl border p-3 shadow-sm shadow-black/5',
        unread ? 'border-brand/40' : 'border-border',
      )}
      onPress={() => onOpen(chat.id)}
      onLongPress={() => onLongPress(chat)}
      delayLongPress={350}
      accessibilityRole="button"
      accessibilityLabel={`Open conversation with ${displayName(chat)}`}
      accessibilityHint="Long press to delete the chat"
      accessibilityActions={[{ name: 'delete', label: 'Delete chat' }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'delete') onLongPress(chat);
      }}
    >
      <View className="mr-3">
        {isGroup ? (
          <View className="border-border h-[46px] w-[46px] items-center justify-center rounded-full border bg-secondary">
            <Users size={18} color={colors.secondaryForeground} />
          </View>
        ) : (
          <Avatar
            name={displayName(chat)}
            uri={chat.otherUser?.avatarUrl}
            preset={chat.otherUser?.avatarPreset}
            size={46}
            role={chat.otherUser?.role}
          />
        )}
      </View>

      <View className="flex-1">
        <View className="flex-row items-center justify-between">
          <View className="mr-2 flex-1 flex-row items-center">
            <Text className="shrink text-sm font-bold" numberOfLines={1}>
              {displayName(chat)}
            </Text>
            {!isGroup && <FacultyBadge role={chat.otherUser?.role} />}
          </View>
          <Text className={cn('text-[11px]', unread ? 'text-brand font-bold' : 'text-muted-foreground')}>
            {chatListTime(last?.createdAt ?? chat.lastActivityAt)}
          </Text>
        </View>

        <View className="mt-0.5 flex-row items-center">
          <Text className="text-brand text-[9.5px] font-bold tracking-[0.4px]">
            {isGroup ? 'GROUP' : chat.otherUser ? roleLabel(chat.otherUser.role).toUpperCase() : 'DIRECT'}
          </Text>
          {isGroup && (
            <Text className="text-muted-foreground ml-1 flex-1 text-[11.5px]" numberOfLines={1}>
              • {chat.memberCount} members
            </Text>
          )}
        </View>

        <View className="mt-1 flex-row items-center justify-between">
          <Text
            className={cn('mr-2 flex-1 text-[12.5px]', unread ? 'text-foreground font-bold' : 'text-subtle')}
            numberOfLines={1}
          >
            {preview}
          </Text>
          {unread && <CountBadge count={chat.unreadCount} />}
        </View>
      </View>
    </Pressable>
  );
});

/** Room for the floating tab bar at the bottom. */
const LIST_PADDING = { padding: 16, paddingBottom: 110 };

export default function ChatsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const { onScrollHandler } = useNavbarScroll();
  const [activeFilter, setActiveFilter] = useState<Filter>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const {
    conversations,
    isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useConversations();
  const incoming = useMessageRequests('incoming');
  const pullToRefresh = useManualRefresh(() => Promise.all([refetch(), incoming.refetch()]));
  const requestCount = incoming.data?.length ?? 0;

  // The search box narrows the inbox already loaded; finding new people is the "+" button.
  const filteredChats = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return conversations.filter((chat) => {
      const matchesFilter =
        activeFilter === 'All' ||
        (activeFilter === 'Direct' && chat.type === 'DIRECT') ||
        (activeFilter === 'Groups' && chat.type === 'GROUP') ||
        (activeFilter === 'Unread' && chat.unreadCount > 0);

      const matchesSearch =
        !needle ||
        displayName(chat).toLowerCase().includes(needle) ||
        (chat.lastMessage?.content.toLowerCase().includes(needle) ?? false);

      return matchesFilter && matchesSearch;
    });
  }, [conversations, activeFilter, searchQuery]);

  const openSearch = () => router.push('/search-users');

  const myId = user?.id;
  const openChat = useCallback(
    (chatId: string) => router.push({ pathname: '/chat/[id]', params: { id: chatId } }),
    [router],
  );
  const deleteConversation = useDeleteConversation();
  const deleteMutate = deleteConversation.mutate;
  const askToDelete = useCallback(
    (chat: ConversationSummary) =>
      confirmDeleteChat(
        { isGroup: chat.type === 'GROUP', isOwner: chat.myRole === 'OWNER', name: displayName(chat) },
        () =>
          deleteMutate(chat.id, {
            onSuccess: () => toast.success(chat.type === 'GROUP' ? 'Group deleted' : 'Chat deleted'),
            onError: (error) =>
              toast.error('Could not delete the chat', error instanceof ApiError ? error.message : undefined),
          }),
      ),
    [deleteMutate],
  );
  const renderChat = useCallback(
    ({ item }: { item: ConversationSummary }) => (
      <ChatRow chat={item} myId={myId} onOpen={openChat} onLongPress={askToDelete} />
    ),
    [myId, openChat, askToDelete],
  );

  // Only shown while someone is waiting on a reply; the incoming box holds PENDING requests only.
  const listHeader = requestCount > 0 ? (
    <Pressable
      className="mb-3.5 flex-row items-center gap-2.5 rounded-2xl border border-notice-border bg-notice p-3 active:opacity-85"
      onPress={() => router.push('/message-requests')}
      accessibilityRole="button"
      accessibilityLabel="Open message requests"
    >
      <View className="bg-card h-[34px] w-[34px] items-center justify-center rounded-full">
        <Inbox size={17} color={colors.primary} />
      </View>
      <View className="flex-1">
        <Text className="text-[13.5px] font-bold text-notice-foreground">Message requests</Text>
        <Text className="mt-px text-[11.5px] text-notice-foreground">
          {`${requestCount} ${requestCount === 1 ? 'person wants' : 'people want'} to message you`}
        </Text>
      </View>
      <CountBadge count={requestCount} />
      <ChevronRight size={18} color={colors.mutedForeground} />
    </Pressable>
  ) : null;

  let emptyState: React.ReactElement;
  if (isLoading) {
    emptyState = <ConversationListSkeleton />;
  } else if (isError) {
    emptyState = <ErrorState error={error} onRetry={() => void refetch()} />;
  } else if (conversations.length === 0) {
    emptyState = (
      <EmptyState
        icon={<MessageCircle size={28} color={colors.mutedForeground} />}
        title="No conversations yet"
        subtitle="Start a conversation or create a group."
        action={
          <Button size="sm" onPress={openSearch}>
            <Search size={14} color={colors.primaryForeground} />
            <Text className="font-bold">Find people</Text>
          </Button>
        }
      />
    );
  } else {
    emptyState = (
      <EmptyState
        icon={<MessageCircle size={28} color={colors.mutedForeground} />}
        title="No conversations found"
        subtitle={searchQuery ? 'Try a different name or keyword.' : `Nothing under "${activeFilter}" yet.`}
      />
    );
  }

  return (
    <SafeAreaView className="bg-background flex-1">
      <KeyboardAvoidingWrapper>
        {/* Header */}
        <View className="bg-background border-border/70 border-b pb-3 pt-2">
          <View className="flex-row items-center justify-between px-4">
            <View>
              <Text accessibilityRole="header" className="text-foreground text-[26px] font-extrabold tracking-tight">
                Chats
              </Text>
              <Text className="text-muted-foreground mt-0.5 text-[11.5px]">
                {user?.university.shortName ?? 'Campus'} Network Discussions
              </Text>
            </View>
            <Button
              variant="brand"
              size="icon"
              onPress={openSearch}
              accessibilityLabel="Start new conversation"
              haptic="medium"
              className="shadow-brand/40 h-11 w-11 rounded-full shadow-md sm:h-11 sm:w-11"
            >
              <Plus size={18} color={colors.onAccent} />
            </Button>
          </View>

          {/* Search Bar */}
          <View className="mx-4 mt-3 justify-center">
            <View pointerEvents="none" className="absolute left-3 z-10">
              <Search size={16} color={colors.mutedForeground} />
            </View>
            <Input
              className="bg-secondary h-11 rounded-2xl border-transparent pl-9 text-[14px] sm:h-11"
              placeholder="Search your conversations..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              clearButtonMode="while-editing"
            />
          </View>

          {/* Category Filter Chips */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="px-4 pt-3">
            {FILTERS.map((filter) => (
              <FilterChip
                key={filter}
                label={filter}
                isActive={activeFilter === filter}
                onPress={() => setActiveFilter(filter)}
              />
            ))}
          </ScrollView>
        </View>

        {/* Chats List */}
        <FlashList
          data={filteredChats}
          keyExtractor={(chat) => chat.id}
          renderItem={renderChat}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={emptyState}
          ListFooterComponent={isFetchingNextPage ? <LoadMoreRowSkeleton card /> : null}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
          }}
          refreshControl={
            <RefreshControl
              refreshing={pullToRefresh.refreshing}
              onRefresh={pullToRefresh.onRefresh}
              tintColor={colors.brand}
              colors={[colors.brand]}
            />
          }
          onScroll={onScrollHandler}
          scrollEventThrottle={16}
          contentContainerStyle={LIST_PADDING}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        />
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}
