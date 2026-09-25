import { useRouter } from 'expo-router';
import { ChevronRight, Inbox, MessageCircle, Plus, Search, Users } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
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
import { ErrorState, LoadingState } from '../../components/StateViews';
import { COLORS, FONTS } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { useNavbarScroll } from '../../context/ScrollContext';
import { useConversations, useMessageRequests } from '../../hooks/useChat';
import { chatListTime, firstName, roleLabel } from '../../lib/format';
import type { ConversationSummary } from '../../types';

const FILTERS = ['All', 'Direct', 'Groups', 'Unread'] as const;
type Filter = (typeof FILTERS)[number];

function displayName(chat: ConversationSummary): string {
  return chat.type === 'GROUP' ? (chat.name ?? 'Group') : (chat.otherUser?.fullName ?? 'Unknown user');
}

export default function ChatsScreen() {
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
    isRefetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useConversations();
  const incoming = useMessageRequests('incoming');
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

  const renderChat = ({ item: chat }: { item: ConversationSummary }) => {
    const isGroup = chat.type === 'GROUP';
    const unread = chat.unreadCount > 0;
    const last = chat.lastMessage;

    let preview = isGroup ? 'Group created - say hello!' : 'No messages yet';
    if (last) {
      const author = last.senderId === user?.id ? 'You' : isGroup ? firstName(last.senderName) : null;
      preview = author ? `${author}: ${last.content}` : last.content;
    }

    return (
      <TouchableOpacity
        style={styles.chatCard}
        activeOpacity={0.85}
        onPress={() => router.push({ pathname: '/chat/[id]', params: { id: chat.id } })}
        accessibilityRole="button"
        accessibilityLabel={`Open conversation with ${displayName(chat)}`}
      >
        <View style={styles.avatarWrapper}>
          {isGroup ? (
            <View style={[styles.avatar, styles.avatarGroup]}>
              <Users size={18} color={COLORS.primaryDark} />
            </View>
          ) : (
            <Avatar name={displayName(chat)} uri={chat.otherUser?.avatarUrl} size={46} role={chat.otherUser?.role} />
          )}
        </View>

        <View style={styles.chatDetails}>
          <View style={styles.nameRow}>
            <View style={styles.chatNameGroup}>
              <Text style={styles.chatName} numberOfLines={1}>
                {displayName(chat)}
              </Text>
              {!isGroup && <FacultyBadge role={chat.otherUser?.role} />}
            </View>
            <Text style={[styles.chatTime, unread && styles.chatTimeUnread]}>
              {chatListTime(last?.createdAt ?? chat.lastActivityAt)}
            </Text>
          </View>

          <View style={styles.subtitleRow}>
            <Text style={styles.badgeText}>
              {isGroup ? 'GROUP' : chat.otherUser ? roleLabel(chat.otherUser.role).toUpperCase() : 'DIRECT'}
            </Text>
            {isGroup && (
              <Text style={styles.chatSubtitle} numberOfLines={1}>
                • {chat.memberCount} members
              </Text>
            )}
          </View>

          <View style={styles.messageRow}>
            <Text style={[styles.lastMessage, unread && styles.lastMessageUnread]} numberOfLines={1}>
              {preview}
            </Text>
            {unread && (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadBadgeText}>
                  {chat.unreadCount > 99 ? '99+' : chat.unreadCount}
                </Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const listHeader = (
    <TouchableOpacity
      style={styles.requestsRow}
      activeOpacity={0.85}
      onPress={() => router.push('/message-requests')}
      accessibilityRole="button"
      accessibilityLabel="Open message requests"
    >
      <View style={styles.requestsIcon}>
        <Inbox size={17} color={COLORS.primaryBrown} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.requestsTitle}>Message requests</Text>
        <Text style={styles.requestsSubtitle}>
          {requestCount > 0
            ? `${requestCount} ${requestCount === 1 ? 'person wants' : 'people want'} to message you`
            : 'No pending requests'}
        </Text>
      </View>
      {requestCount > 0 && (
        <View style={styles.unreadBadge}>
          <Text style={styles.unreadBadgeText}>{requestCount}</Text>
        </View>
      )}
      <ChevronRight size={18} color={COLORS.mutedText} />
    </TouchableOpacity>
  );

  let emptyState: React.ReactElement;
  if (isLoading) {
    emptyState = <LoadingState label="Loading conversations..." />;
  } else if (isError) {
    emptyState = <ErrorState error={error} onRetry={() => void refetch()} />;
  } else if (conversations.length === 0) {
    emptyState = (
      <View style={styles.emptyContainer}>
        <MessageCircle size={36} color={COLORS.mutedText} />
        <Text style={styles.emptyTitle}>No conversations yet</Text>
        <Text style={styles.emptySubtitle}>
          Find a classmate or faculty member and send them a message request, or start a group.
        </Text>
        <TouchableOpacity style={styles.emptyAction} onPress={openSearch} activeOpacity={0.85}>
          <Search size={14} color={COLORS.whiteText} />
          <Text style={styles.emptyActionText}>Find people</Text>
        </TouchableOpacity>
      </View>
    );
  } else {
    emptyState = (
      <View style={styles.emptyContainer}>
        <MessageCircle size={36} color={COLORS.mutedText} />
        <Text style={styles.emptyTitle}>No conversations found</Text>
        <Text style={styles.emptySubtitle}>
          {searchQuery ? 'Try a different name or keyword.' : `Nothing under "${activeFilter}" yet.`}
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingWrapper>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View>
              <Text style={styles.headerTitle}>Chats</Text>
              <Text style={styles.headerSubtitle}>
                {user?.university.shortName ?? 'Campus'} Network Discussions
              </Text>
            </View>
            <TouchableOpacity
              style={styles.newChatBtn}
              activeOpacity={0.8}
              onPress={openSearch}
              accessibilityRole="button"
              accessibilityLabel="Start new conversation"
            >
              <Plus size={18} color={COLORS.whiteText} />
            </TouchableOpacity>
          </View>

          {/* Search Bar */}
          <View style={styles.searchContainer}>
            <Search size={16} color={COLORS.mutedText} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search your conversations..."
              placeholderTextColor={COLORS.mutedText}
              value={searchQuery}
              onChangeText={setSearchQuery}
              clearButtonMode="while-editing"
            />
          </View>

          {/* Category Filter Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filtersRow}
          >
            {FILTERS.map((filter) => {
              const isActive = activeFilter === filter;
              return (
                <TouchableOpacity
                  key={filter}
                  style={[styles.filterChip, isActive && styles.filterChipActive]}
                  onPress={() => setActiveFilter(filter)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                    {filter}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Chats List */}
        <FlatList
          data={filteredChats}
          keyExtractor={(chat) => chat.id}
          renderItem={renderChat}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={emptyState}
          ListFooterComponent={
            isFetchingNextPage ? (
              <ActivityIndicator style={{ marginVertical: 16 }} color={COLORS.accentOrange} />
            ) : null
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
          }}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching && !isFetchingNextPage}
              onRefresh={() => {
                void refetch();
                void incoming.refetch();
              }}
              tintColor={COLORS.accentOrange}
              colors={[COLORS.accentOrange]}
            />
          }
          onScroll={onScrollHandler}
          scrollEventThrottle={16}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        />
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF7F2',
  },
  header: {
    backgroundColor: COLORS.lightBeige,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderBeige,
    paddingTop: 10,
    paddingBottom: 12,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: FONTS.bold as any,
    color: COLORS.primaryDark,
  },
  headerSubtitle: {
    fontSize: 11.5,
    color: COLORS.mutedText,
    marginTop: 2,
  },
  newChatBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.accentOrange,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.accentOrange,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 3,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 12,
    height: 40,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.darkText,
    paddingVertical: 0,
  },
  filtersRow: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
  },
  filterChipActive: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primaryDark,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: FONTS.medium as any,
    color: COLORS.secondaryText,
  },
  filterChipTextActive: {
    color: COLORS.whiteText,
    fontWeight: FONTS.bold as any,
  },
  content: {
    padding: 16,
    paddingBottom: 110,
  },
  requestsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.subCardBackground,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F5DCA8',
    padding: 12,
    marginBottom: 14,
    gap: 10,
  },
  requestsIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestsTitle: {
    fontSize: 13.5,
    fontWeight: FONTS.bold as any,
    color: COLORS.grantText,
  },
  requestsSubtitle: {
    fontSize: 11.5,
    color: COLORS.grantText,
    marginTop: 1,
  },
  chatCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 12,
    marginBottom: 10,
    alignItems: 'center',
  },
  avatarWrapper: {
    position: 'relative',
    marginRight: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.lightBeige,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
  },
  avatarGroup: {
    backgroundColor: '#EAE1D7',
  },
  chatDetails: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chatNameGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  chatName: {
    fontSize: 14,
    fontWeight: FONTS.bold as any,
    color: COLORS.darkText,
    flexShrink: 1,
  },
  chatTime: {
    fontSize: 11,
    color: COLORS.mutedText,
  },
  chatTimeUnread: {
    color: COLORS.accentOrange,
    fontWeight: FONTS.bold as any,
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  badgeText: {
    fontSize: 9.5,
    fontWeight: FONTS.bold as any,
    color: COLORS.accentOrange,
    letterSpacing: 0.4,
  },
  chatSubtitle: {
    fontSize: 11.5,
    color: COLORS.mutedText,
    marginLeft: 4,
    flex: 1,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  lastMessage: {
    fontSize: 12.5,
    color: COLORS.secondaryText,
    flex: 1,
    marginRight: 8,
  },
  lastMessageUnread: {
    fontWeight: FONTS.bold as any,
    color: COLORS.darkText,
  },
  unreadBadge: {
    backgroundColor: COLORS.accentOrange,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    minWidth: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadBadgeText: {
    color: COLORS.whiteText,
    fontSize: 10,
    fontWeight: FONTS.bold as any,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 50,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: FONTS.bold as any,
    color: COLORS.darkText,
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 12.5,
    color: COLORS.mutedText,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  emptyAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryBrown,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    marginTop: 16,
  },
  emptyActionText: {
    color: COLORS.whiteText,
    fontWeight: FONTS.bold as any,
    fontSize: 12.5,
  },
});
