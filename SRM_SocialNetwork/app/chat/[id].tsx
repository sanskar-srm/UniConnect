import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { AlertCircle, ArrowLeft, MessageCircle, Send, Users } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '../../components/Avatar';
import { FacultyBadge } from '../../components/FacultyBadge';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { EmptyState, ErrorState, LoadingState } from '../../components/StateViews';
import { COLORS, FONTS } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import {
  useConversation,
  useMarkConversationRead,
  useMessages,
  useSendMessage,
} from '../../hooks/useChat';
import { ApiError } from '../../lib/api';
import { useOutbox } from '../../lib/chatCache';
import {
  firstName,
  isSameCalendarDay,
  isVerified,
  messageDayLabel,
  messageTime,
  roleLabel,
} from '../../lib/format';
import type { ChatMessage, UserRole } from '../../types';

/** A row in the list: a confirmed message, or one of ours still in the outbox. */
interface Row {
  key: string;
  content: string;
  createdAt: string;
  senderId: string;
  senderName: string;
  senderAvatar: string | null;
  senderRole: UserRole | null;
  pending?: { clientId: string; status: 'sending' | 'failed' };
}

export default function ChatScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const conversationId = id ?? '';
  const { user } = useAuth();

  const conversationQuery = useConversation(conversationId);
  const messagesQuery = useMessages(conversationId);
  const outboxItems = useOutbox(conversationId);
  const { send, retry, discard } = useSendMessage(conversationId);
  const markRead = useMarkConversationRead(conversationId);

  const [draft, setDraft] = useState('');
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
      senderRole: user?.role ?? null,
      pending: { clientId: item.clientId, status: item.status },
    }));
    const confirmed: Row[] = messagesQuery.messages.map((message: ChatMessage) => ({
      key: message.id,
      content: message.content,
      createdAt: message.createdAt,
      senderId: message.sender.id,
      senderName: message.sender.fullName,
      senderAvatar: message.sender.avatarUrl,
      senderRole: message.sender.role,
    }));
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
      return () => {
        focused.current = false;
      };
      // Re-run only when the conversation changes; newer messages are handled by the effect below.
    }, [conversationId]),
  );

  useEffect(() => {
    markIfNeeded();
  }, [markIfNeeded]);

  const handleSend = () => {
    const content = draft.trim();
    if (!content) return;
    setDraft('');
    setSendError(null);
    send(content).catch((error: unknown) => {
      setSendError(error instanceof ApiError ? error.message : 'Message not sent.');
    });
  };

  const handleFailedPress = (row: Row) => {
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
  };

  const openDetails = () => {
    if (!conversation) return;
    if (isGroup) {
      router.push({ pathname: '/group-info/[id]', params: { id: conversation.id } });
    } else if (conversation.otherUser) {
      router.push({ pathname: '/user/[id]', params: { id: conversation.otherUser.id } });
    }
  };

  const renderRow = ({ item, index }: { item: Row; index: number }) => {
    const mine = item.senderId === user?.id;
    // The list is inverted: index + 1 is the message shown ABOVE this one.
    const above = rows[index + 1];
    const showDay = !above || !isSameCalendarDay(above.createdAt, item.createdAt);
    const showSender = isGroup && !mine && (showDay || above?.senderId !== item.senderId);
    const failed = item.pending?.status === 'failed';

    return (
      <View>
        {showDay && (
          <View style={styles.dayRow}>
            <Text style={styles.dayText}>{messageDayLabel(item.createdAt)}</Text>
          </View>
        )}

        <View style={[styles.messageRow, mine ? styles.rowMine : styles.rowTheirs]}>
          {isGroup && !mine && (
            <View style={styles.bubbleAvatar}>
              {showSender ? (
                <Avatar name={item.senderName} uri={item.senderAvatar} size={28} role={item.senderRole} />
              ) : null}
            </View>
          )}

          <TouchableOpacity
            activeOpacity={failed ? 0.7 : 1}
            disabled={!failed}
            onPress={() => handleFailedPress(item)}
            style={[
              styles.bubble,
              mine ? styles.bubbleMine : styles.bubbleTheirs,
              item.pending?.status === 'sending' && styles.bubbleSending,
              failed && styles.bubbleFailed,
            ]}
          >
            {showSender && (
              <View style={styles.senderRow}>
                <Text style={styles.senderName}>{item.senderName}</Text>
                <FacultyBadge role={item.senderRole} />
              </View>
            )}
            <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>{item.content}</Text>
            <Text style={[styles.bubbleTime, mine && styles.bubbleTimeMine]}>
              {item.pending?.status === 'sending'
                ? 'Sending...'
                : failed
                  ? 'Not sent - tap to retry'
                  : messageTime(item.createdAt)}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const title = isGroup ? (conversation?.name ?? 'Group') : (conversation?.otherUser?.fullName ?? '');
  const subtitle = isGroup
    ? `${conversation?.memberCount ?? 0} members • tap for info`
    : conversation?.otherUser
      ? roleLabel(conversation.otherUser.role)
      : '';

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

        {conversation ? (
          <TouchableOpacity
            style={styles.headerIdentity}
            activeOpacity={0.85}
            onPress={openDetails}
            accessibilityRole="button"
            accessibilityLabel={isGroup ? 'Group info' : `Open ${title}'s profile`}
          >
            {isGroup ? (
              <View style={styles.groupAvatar}>
                <Users size={17} color={COLORS.primaryDark} />
              </View>
            ) : (
              <Avatar
                name={title}
                uri={conversation.otherUser?.avatarUrl}
                size={38}
                role={conversation.otherUser?.role}
              />
            )}
            <View style={styles.headerText}>
              <View style={styles.headerTitleRow}>
                <Text style={styles.headerTitle} numberOfLines={1}>
                  {title}
                </Text>
                {!isGroup && <FacultyBadge role={conversation.otherUser?.role} />}
              </View>
              {subtitle ? (
                <Text style={styles.headerSubtitle} numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
          </TouchableOpacity>
        ) : (
          <View style={styles.headerIdentity} />
        )}
      </View>

      <KeyboardAvoidingWrapper keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
        {conversationQuery.isLoading ? (
          <LoadingState label="Opening conversation..." />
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
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            onEndReachedThreshold={0.3}
            onEndReached={() => {
              if (messagesQuery.hasNextPage && !messagesQuery.isFetchingNextPage) {
                void messagesQuery.fetchNextPage();
              }
            }}
            ListFooterComponent={
              messagesQuery.isFetchingNextPage ? (
                <ActivityIndicator style={{ marginVertical: 14 }} color={COLORS.accentOrange} />
              ) : null
            }
            ListEmptyComponent={
              messagesQuery.isLoading ? (
                <LoadingState label="Loading messages..." />
              ) : (
                <EmptyState
                  icon={<MessageCircle size={28} color={COLORS.mutedText} />}
                  title="No messages yet"
                  subtitle={isGroup ? `Say hello to ${title}.` : `Say hello to ${firstName(title)}.`}
                />
              )
            }
          />
        )}

        {sendError && (
          <View style={styles.errorBar}>
            <AlertCircle size={13} color="#B23A3A" />
            <Text style={styles.errorText}>{sendError}</Text>
          </View>
        )}

        {conversation &&
          (canSend ? (
            <View style={styles.composer}>
              <TextInput
                style={styles.composerInput}
                placeholder="Write a message..."
                placeholderTextColor={COLORS.mutedText}
                value={draft}
                onChangeText={setDraft}
                multiline
                maxLength={4000}
              />
              <TouchableOpacity
                onPress={handleSend}
                disabled={!draft.trim()}
                style={[styles.sendBtn, !draft.trim() && styles.sendBtnDisabled]}
                accessibilityRole="button"
                accessibilityLabel="Send message"
              >
                <Send size={16} color={COLORS.whiteText} />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.lockedComposer}>
              <Text style={styles.lockedText}>Sending messages needs a verified university email.</Text>
            </View>
          ))}
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF7F2' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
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
  headerIdentity: { flex: 1, flexDirection: 'row', alignItems: 'center', marginLeft: 12 },
  groupAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EAE1D7',
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: { flex: 1, marginLeft: 10 },
  headerTitleRow: { flexDirection: 'row', alignItems: 'center' },
  headerTitle: { fontSize: 15, fontWeight: FONTS.bold as any, color: COLORS.darkText, flexShrink: 1 },
  headerSubtitle: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 1 },
  listContent: { paddingHorizontal: 12, paddingVertical: 12, flexGrow: 1 },
  dayRow: { alignItems: 'center', marginVertical: 10 },
  dayText: {
    fontSize: 10.5,
    fontWeight: FONTS.bold as any,
    color: COLORS.mutedText,
    backgroundColor: COLORS.lightBeige,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: 'hidden',
  },
  messageRow: { flexDirection: 'row', marginVertical: 3, alignItems: 'flex-end' },
  rowMine: { justifyContent: 'flex-end' },
  rowTheirs: { justifyContent: 'flex-start' },
  bubbleAvatar: { width: 28, marginRight: 6 },
  bubble: {
    maxWidth: '78%',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 6,
  },
  bubbleMine: { backgroundColor: COLORS.primaryBrown, borderBottomRightRadius: 4 },
  bubbleTheirs: {
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderBottomLeftRadius: 4,
  },
  bubbleSending: { opacity: 0.6 },
  bubbleFailed: { backgroundColor: '#8C4A3A' },
  senderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
  senderName: {
    fontSize: 11,
    fontWeight: FONTS.bold as any,
    color: COLORS.accentOrange,
  },
  bubbleText: { fontSize: 14, color: COLORS.darkText, lineHeight: 19 },
  bubbleTextMine: { color: COLORS.whiteText },
  bubbleTime: { fontSize: 10, color: COLORS.mutedText, marginTop: 3, alignSelf: 'flex-end' },
  bubbleTimeMine: { color: '#E9DCCF' },
  errorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  errorText: { fontSize: 12, color: '#B23A3A', flex: 1 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.cardBackground,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderBeige,
  },
  composerInput: {
    flex: 1,
    marginRight: 10,
    maxHeight: 120,
    minHeight: 40,
    backgroundColor: '#FCFAF7',
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'ios' ? 11 : 8,
    paddingBottom: Platform.OS === 'ios' ? 11 : 8,
    fontSize: 13.5,
    color: COLORS.darkText,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryBrown,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.4 },
  lockedComposer: {
    padding: 14,
    backgroundColor: COLORS.cardBackground,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderBeige,
  },
  lockedText: { fontSize: 12, color: COLORS.mutedText, textAlign: 'center' },
});
