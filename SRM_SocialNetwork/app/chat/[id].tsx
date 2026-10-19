import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { AlertCircle, MessageCircle, Send, Trash2, Users } from 'lucide-react-native';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Platform, Pressable, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Avatar } from '../../components/Avatar';
import { BackButton } from '../../components/BackButton';
import { FacultyBadge } from '../../components/FacultyBadge';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { ChatHeaderSkeleton, ChatMessagesSkeleton, LoadMoreRowSkeleton } from '../../components/ListSkeletons';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import {
  useConversation,
  useDeleteConversation,
  useDeleteMessage,
  useMarkConversationRead,
  useMessages,
  useSendMessage,
} from '../../hooks/useChat';
import { ApiError } from '../../lib/api';
import { haptics } from '../../lib/haptics';
import { setActiveConversation } from '../../lib/push';
import { useOutbox } from '../../lib/chatCache';
import { toast } from '../../lib/toast';
import { AdminBadge } from '../../components/AdminBadge';
import { confirmDeleteChat } from '../../components/confirmDeleteChat';
import {
  firstName,
  isSameCalendarDay,
  isVerified,
  messageDayLabel,
  messageTime,
  roleLabel,
} from '../../lib/format';
import type { AvatarPreset, ChatMessage, UserRole } from '../../types';
import { useTheme } from '../../theme';

/** A row in the list: a confirmed message, or one of ours still in the outbox. */
interface Row {
  key: string;
  content: string;
  createdAt: string;
  senderId: string;
  senderName: string;
  senderAvatar: string | null;
  senderAvatarPreset: AvatarPreset | null;
  senderRole: UserRole | null;
  pending?: { clientId: string; status: 'sending' | 'failed' };
}

/**
 * Confirmed messages keep their object identity in the cache when new ones arrive, so their
 * rows can too - which is what lets the memoized MessageRow skip every untouched bubble.
 */
const confirmedRows = new WeakMap<ChatMessage, Row>();
function confirmedRow(message: ChatMessage): Row {
  let row = confirmedRows.get(message);
  if (!row) {
    row = {
      key: message.id,
      content: message.content,
      createdAt: message.createdAt,
      senderId: message.sender.id,
      senderName: message.sender.fullName,
      senderAvatar: message.sender.avatarUrl,
      senderAvatarPreset: message.sender.avatarPreset ?? null,
      senderRole: message.sender.role,
    };
    confirmedRows.set(message, row);
  }
  return row;
}

export default function ChatScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const conversationId = id ?? '';
  const { user } = useAuth();

  const conversationQuery = useConversation(conversationId);
  const messagesQuery = useMessages(conversationId);
  const outboxItems = useOutbox(conversationId);
  const { send, retry, discard } = useSendMessage(conversationId);
  const markRead = useMarkConversationRead(conversationId);

  const [sendError, setSendError] = useState<string | null>(null);

  const conversation = conversationQuery.data;
  const isGroup = conversation?.type === 'GROUP';
  const canSend = user ? isVerified(user.verificationStatus) : false;

  // Newest first, to match the inverted list. Unsent messages are always the newest.
  const rows = useMemo<Row[]>(() => {
    const pending: Row[] = outboxItems.map((item) => ({
      key: `local-${item.clientId}`,
      content: item.content,
      createdAt: item.createdAt,
      senderId: user?.id ?? '',
      senderName: user?.fullName ?? '',
      senderAvatar: user?.avatarUrl ?? null,
      senderAvatarPreset: user?.avatarPreset ?? null,
      senderRole: user?.role ?? null,
      pending: { clientId: item.clientId, status: item.status },
    }));
    const confirmed: Row[] = messagesQuery.messages.map(confirmedRow);
    return [...pending, ...confirmed];
  }, [outboxItems, messagesQuery.messages, user]);

  // Move the read marker when the chat is opened, and again whenever someone else's
  // message lands while it is on screen.
  const newestFromOthers = messagesQuery.messages.find((message) => message.sender.id !== user?.id)?.id;
  const focused = useRef(false);
  const lastMarked = useRef<string | undefined>(undefined);
  const markReadMutate = markRead.mutate;

  const markIfNeeded = useCallback(() => {
    if (!conversationId || !focused.current) return;
    if (lastMarked.current === newestFromOthers && lastMarked.current !== undefined) return;
    lastMarked.current = newestFromOthers;
    markReadMutate();
  }, [conversationId, newestFromOthers, markReadMutate]);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      lastMarked.current = undefined;
      markIfNeeded();
      // Pushes for this chat are not shown as banners while it is on screen.
      setActiveConversation(conversationId);
      return () => {
        focused.current = false;
        setActiveConversation(null);
      };
      // Re-run only when the conversation changes; newer messages are handled by the effect below.
    }, [conversationId]),
  );

  useEffect(() => {
    markIfNeeded();
  }, [markIfNeeded]);

  const handleSend = useCallback(
    (content: string) => {
      setSendError(null);
      send(content).catch((error: unknown) => {
        setSendError(error instanceof ApiError ? error.message : 'Message not sent.');
      });
    },
    [send],
  );

  const handleFailedPress = useCallback((row: Row) => {
    if (!row.pending) return;
    const { clientId } = row.pending;
    Alert.alert('Message not sent', 'Try sending it again?', [
      { text: 'Delete', style: 'destructive', onPress: () => discard(clientId) },
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Retry',
        onPress: () => {
          setSendError(null);
          retry(clientId, row.content).catch((error: unknown) =>
            setSendError(error instanceof ApiError ? error.message : 'Message not sent.'),
          );
        },
      },
    ]);
  }, [discard, retry]);

  const openDetails = () => {
    if (!conversation) return;
    if (isGroup) {
      router.push({ pathname: '/group-info/[id]', params: { id: conversation.id } });
    } else if (conversation.otherUser) {
      router.push({ pathname: '/user/[id]', params: { id: conversation.otherUser.id } });
    }
  };

  const deleteMessageMutate = useDeleteMessage(conversationId).mutate;
  const handleLongPress = useCallback(
    (row: Row) => {
      if (row.pending) return;
      haptics.warning();
      const mine = row.senderId === user?.id;
      Alert.alert(
        'Delete message?',
        mine
          ? `It will be deleted for everyone in this chat. This cannot be undone.`
          : `Delete ${firstName(row.senderName)}'s message for everyone in the group? This cannot be undone.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () =>
              deleteMessageMutate(row.key, {
                onError: (error) =>
                  toast.error('Could not delete the message', error instanceof ApiError ? error.message : undefined),
              }),
          },
        ],
      );
    },
    [deleteMessageMutate, user?.id],
  );

  const myId = user?.id;
  const isOwner = conversation?.myRole === 'OWNER';
  const renderRow = useCallback(
    ({ item, index }: { item: Row; index: number }) => {
      const mine = item.senderId === myId;
      // The list is inverted: index + 1 is the message shown ABOVE this one.
      const above = rows[index + 1];
      const showDay = !above || !isSameCalendarDay(above.createdAt, item.createdAt);
      const showSender = isGroup && !mine && (showDay || above?.senderId !== item.senderId);
      // index - 1 is the message shown BELOW this one: only the last bubble of a run keeps its tail.
      const below = rows[index - 1];
      const tail = !below || below.senderId !== item.senderId || !isSameCalendarDay(below.createdAt, item.createdAt);
      return (
        <MessageRow
          item={item}
          mine={mine}
          isGroup={isGroup}
          showDay={showDay}
          showSender={showSender}
          tail={tail}
          onFailedPress={handleFailedPress}
          // Your own messages; in a group, the owner may remove anyone's.
          onLongPress={!item.pending && (mine || (isGroup && isOwner)) ? handleLongPress : undefined}
        />
      );
    },
    [rows, myId, isGroup, isOwner, handleFailedPress, handleLongPress],
  );

  const title = isGroup ? (conversation?.name ?? 'Group') : (conversation?.otherUser?.fullName ?? '');

  const deleteConversation = useDeleteConversation();
  const askToDelete = () =>
    confirmDeleteChat({ isGroup, isOwner: conversation?.myRole === 'OWNER', name: title }, () =>
      deleteConversation.mutate(conversationId, {
        onSuccess: () => {
          toast.success(isGroup ? 'Group deleted' : 'Chat deleted');
          router.back();
        },
        onError: (error) =>
          toast.error('Could not delete the chat', error instanceof ApiError ? error.message : undefined),
      }),
    );

  // Deleted by the other side while open: the realtime event drops it and the refetch 404s.
  const goneElsewhere =
    !deleteConversation.isPending &&
    conversationQuery.error instanceof ApiError &&
    conversationQuery.error.status === 404;
  useEffect(() => {
    if (!goneElsewhere) return;
    toast.info('This chat was deleted');
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/chats');
  }, [goneElsewhere, router]);
  const subtitle = isGroup
    ? `${conversation?.memberCount ?? 0} members • tap for info`
    : conversation?.otherUser
      ? roleLabel(conversation.otherUser.role)
      : '';

  return (
    <SafeAreaView className="bg-background flex-1">
      <View className="bg-background border-border/70 min-h-[60px] flex-row items-center border-b px-4 py-2">
        <BackButton onPress={() => router.back()} />

        {conversation ? (
          <Pressable
            className="ml-3 flex-1 flex-row items-center active:opacity-85"
            onPress={openDetails}
            accessibilityRole="button"
            accessibilityLabel={isGroup ? 'Group info' : `Open ${title}'s profile`}
          >
            {isGroup ? (
              <View className="border-border h-[38px] w-[38px] items-center justify-center rounded-full border bg-secondary">
                <Users size={17} color={colors.secondaryForeground} />
              </View>
            ) : (
              <Avatar
                name={title}
                uri={conversation.otherUser?.avatarUrl}
                preset={conversation.otherUser?.avatarPreset}
                size={38}
                role={conversation.otherUser?.role}
                admin={conversation.otherUser?.isAdmin}
              />
            )}
            <View className="ml-2.5 flex-1">
              <View className="flex-row items-center">
                <Text className="shrink text-[15px] font-bold" numberOfLines={1}>
                  {title}
                </Text>
                {!isGroup && <FacultyBadge role={conversation.otherUser?.role} />}
                {!isGroup && <AdminBadge isAdmin={conversation.otherUser?.isAdmin} />}
              </View>
              {subtitle ? (
                <Text className="text-muted-foreground mt-px text-[11.5px]" numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
          </Pressable>
        ) : conversationQuery.isLoading ? (
          <ChatHeaderSkeleton />
        ) : (
          <View className="ml-3 flex-1" />
        )}

        {conversation && (!isGroup || conversation.myRole === 'OWNER') ? (
          <Button
            variant="ghost"
            size="icon"
            onPress={askToDelete}
            loading={deleteConversation.isPending}
            accessibilityLabel={isGroup ? 'Delete group' : 'Delete chat'}
            className="active:bg-destructive/10 ml-1 h-10 w-10 rounded-full sm:h-10 sm:w-10"
          >
            <Trash2 size={19} color={colors.destructive} />
          </Button>
        ) : null}
      </View>

      <KeyboardAvoidingWrapper keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
        {conversationQuery.isLoading ? (
          <ChatMessagesSkeleton />
        ) : conversationQuery.isError ? (
          <ErrorState error={conversationQuery.error} onRetry={() => void conversationQuery.refetch()} />
        ) : messagesQuery.isError && rows.length === 0 ? (
          <ErrorState error={messagesQuery.error} onRetry={() => void messagesQuery.refetch()} />
        ) : (
          <FlatList
            data={rows}
            keyExtractor={(row) => row.key}
            renderItem={renderRow}
            inverted={rows.length > 0}
            initialNumToRender={15}
            maxToRenderPerBatch={10}
            windowSize={11}
            removeClippedSubviews={Platform.OS === 'android'}
            contentContainerClassName="grow px-3 py-3"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onEndReachedThreshold={0.3}
            onEndReached={() => {
              if (messagesQuery.hasNextPage && !messagesQuery.isFetchingNextPage) {
                void messagesQuery.fetchNextPage();
              }
            }}
            ListFooterComponent={
              messagesQuery.isFetchingNextPage ? <LoadMoreRowSkeleton /> : null
            }
            ListEmptyComponent={
              messagesQuery.isLoading ? (
                <ChatMessagesSkeleton group={isGroup} />
              ) : (
                <EmptyState
                  icon={<MessageCircle size={28} color={colors.mutedForeground} />}
                  title="No messages yet"
                  subtitle={isGroup ? `Say hello to ${title}.` : `Say hello to ${firstName(title)}.`}
                />
              )
            }
          />
        )}

        {sendError && (
          <View className="flex-row items-center gap-1.5 px-4 pb-1.5">
            <AlertCircle size={13} color={colors.destructive} />
            <Text className="text-destructive flex-1 text-xs">{sendError}</Text>
          </View>
        )}

        {conversation &&
          (canSend ? (
            <Composer onSend={handleSend} />
          ) : (
            <View className="bg-card border-border border-t p-3.5">
              <Text className="text-muted-foreground text-center text-xs">
                Sending messages needs a verified university email.
              </Text>
            </View>
          ))}
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}

/**
 * One bubble (with its day divider). Memoized: rows keep their object identity until their
 * message changes, so new messages and outbox updates re-render only the rows they touch.
 */
const MessageRow = memo(function MessageRow({
  item,
  mine,
  isGroup,
  showDay,
  showSender,
  tail,
  onFailedPress,
  onLongPress,
}: {
  item: Row;
  mine: boolean;
  isGroup: boolean;
  showDay: boolean;
  showSender: boolean;
  /** Last bubble of a run from one sender: it keeps the pointed corner and the wider gap. */
  tail: boolean;
  onFailedPress: (row: Row) => void;
  /** Set only when this message may be deleted by the viewer. */
  onLongPress?: (row: Row) => void;
}) {
  const failed = item.pending?.status === 'failed';
  // Only genuinely new bubbles animate in: our own while sending, and others' that just arrived.
  // History (opening a chat, scrolling back) never animates. Decided once, at mount.
  const [entering] = React.useState(() =>
    item.pending?.status === 'sending'
      ? FadeInDown.springify().damping(18).stiffness(220)
      : !mine && Date.now() - Date.parse(item.createdAt) < 5000
        ? FadeIn.duration(220)
        : undefined,
  );

  return (
    <View>
      {showDay && (
        <View className="my-2.5 items-center">
          <Text className="bg-secondary text-muted-foreground overflow-hidden rounded-full px-2.5 py-0.5 text-[10.5px] font-bold">
            {messageDayLabel(item.createdAt)}
          </Text>
        </View>
      )}

      <Animated.View entering={entering}>
        <View className={cn('flex-row items-end', tail ? 'mb-1.5 mt-[2px]' : 'my-[1.5px]', mine ? 'justify-end' : 'justify-start')}>
          {isGroup && !mine && (
            <View className="mr-1.5 w-7">
              {showSender ? (
                <Avatar
                  name={item.senderName}
                  uri={item.senderAvatar}
                  preset={item.senderAvatarPreset}
                  size={28}
                  role={item.senderRole}
                />
              ) : null}
            </View>
          )}

          <Pressable
            disabled={!failed && !onLongPress}
            onPress={() => onFailedPress(item)}
            onLongPress={onLongPress ? () => onLongPress(item) : undefined}
            accessibilityHint={onLongPress ? 'Long press to delete' : undefined}
            className={cn(
              // `active:` stays unconditional: adding a pseudo-class after mount makes css-interop
              // remount the bubble (and crash in dev). It only shows while pressable (failed, or deletable).
              'max-w-[78%] rounded-[20px] px-3.5 pb-1.5 pt-2 active:opacity-70',
              mine ? 'bg-primary' : 'bg-card border-border border',
              tail && (mine ? 'rounded-br-[6px]' : 'rounded-bl-[6px]'),
              item.pending?.status === 'sending' && 'opacity-60',
              failed && 'bg-destructive',
            )}
          >
            {showSender && (
              <View className="mb-0.5 flex-row items-center">
                <Text className="text-brand text-[11px] font-bold">{item.senderName}</Text>
                <FacultyBadge role={item.senderRole} />
              </View>
            )}
            <Text className={cn('text-sm leading-[19px]', mine && 'text-primary-foreground')}>{item.content}</Text>
            <Text className={cn('mt-[3px] self-end text-[10px]', mine ? 'text-primary-foreground/70' : 'text-muted-foreground')}>
              {item.pending?.status === 'sending'
                ? 'Sending...'
                : failed
                  ? 'Not sent - tap to retry'
                  : messageTime(item.createdAt)}
            </Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
});

/** Owns the draft, so typing re-renders only the input - not the whole conversation. */
function Composer({ onSend }: { onSend: (content: string) => void }) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState('');

  const submit = () => {
    const content = draft.trim();
    if (!content) return;
    setDraft('');
    onSend(content);
  };

  return (
    <View className="bg-card border-border flex-row items-end gap-2.5 border-t px-3 py-2.5">
      <Textarea
        className="max-h-[120px] min-h-10 flex-1 rounded-[20px] bg-background px-3.5 text-[13.5px] shadow-none"
        style={{ paddingTop: Platform.OS === 'ios' ? 11 : 8, paddingBottom: Platform.OS === 'ios' ? 11 : 8 }}
        placeholder="Write a message..."
        placeholderTextColor={colors.mutedForeground}
        value={draft}
        onChangeText={setDraft}
        numberOfLines={5}
        maxLength={4000}
      />
      <Button
        size="icon"
        onPress={submit}
        disabled={!draft.trim()}
        accessibilityLabel="Send message"
        className="h-10 w-10 rounded-full sm:h-10 sm:w-10"
      >
        <Send size={16} color={colors.primaryForeground} />
      </Button>
    </View>
  );
}
