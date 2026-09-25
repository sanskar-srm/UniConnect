import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Clock,
  MessageCircle,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  Share,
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
import { useRevealFocusedInput } from '../../components/KeyboardAwareScrollView';
import { PostCard } from '../../components/PostCard';
import { EmptyState, ErrorState, LoadingState } from '../../components/StateViews';
import { COLORS, FONTS } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import {
  useAcceptMessageRequest,
  useCreateMessageRequest,
  useRejectMessageRequest,
} from '../../hooks/useChat';
import { useFeed } from '../../hooks/useFeed';
import { useUserProfile } from '../../hooks/useUsers';
import { ApiError } from '../../lib/api';
import {
  designationLabel,
  displayName,
  firstName,
  isVerified,
  roleLabel,
  timeAgo,
  verificationLabel,
} from '../../lib/format';
import type { Post, UserProfileResponse } from '../../types';

export default function UserProfileScreen() {
  const router = useRouter();
  const { id, compose } = useLocalSearchParams<{ id: string; compose?: string }>();
  const { user: me } = useAuth();

  const profileQuery = useUserProfile(id);
  const profile = profileQuery.data;
  const isSelf = me?.id === id;

  // Your own profile already has a home - the Profile tab.
  useEffect(() => {
    if (isSelf) router.replace('/(tabs)/profile');
  }, [isSelf, router]);

  const postsQuery = useFeed({ authorId: id ?? null, live: false });
  // The message-request composer sits in the list header; keep it above the keyboard.
  const { ref: listRef, scrollProps } = useRevealFocusedInput();

  if (isSelf) return null;

  const renderPost = ({ item }: { item: Post }) => (
    <PostCard
      post={item}
      authorLink={false}
      onComment={() => router.push({ pathname: '/comments', params: { postId: item.id } })}
      onPress={() => router.push({ pathname: '/comments', params: { postId: item.id } })}
      onShare={() =>
        void Share.share({ message: `${item.author.fullName} on UniConnect:\n\n${item.content}` })
      }
    />
  );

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
        <Text style={styles.headerTitle} numberOfLines={1}>
          {profile ? displayName(profile.user) : 'Profile'}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingWrapper keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
        {profileQuery.isLoading ? (
          <LoadingState label="Loading profile..." />
        ) : profileQuery.isError || !profile ? (
          <ErrorState error={profileQuery.error} onRetry={() => void profileQuery.refetch()} />
        ) : (
          <FlatList
            ref={listRef}
            {...scrollProps}
            data={postsQuery.posts}
            keyExtractor={(item) => item.id}
            renderItem={renderPost}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={profileQuery.isRefetching}
                onRefresh={() => {
                  void profileQuery.refetch();
                  void postsQuery.refetch();
                }}
                tintColor={COLORS.accentOrange}
                colors={[COLORS.accentOrange]}
              />
            }
            onEndReachedThreshold={0.4}
            onEndReached={() => {
              if (postsQuery.hasNextPage && !postsQuery.isFetchingNextPage) void postsQuery.fetchNextPage();
            }}
            ListHeaderComponent={
              <View>
                <ProfileCard profile={profile} />
                <MessageAction profile={profile} autoCompose={compose === '1'} />
                <Text style={styles.sectionTitle}>Posts</Text>
              </View>
            }
            ListEmptyComponent={
              postsQuery.isLoading ? (
                <LoadingState label="Loading posts..." />
              ) : postsQuery.isError ? (
                <ErrorState error={postsQuery.error} onRetry={() => void postsQuery.refetch()} />
              ) : (
                <EmptyState
                  title="No posts to show"
                  subtitle={`${firstName(profile.user.fullName)} has not posted in your university feed.`}
                />
              )
            }
            ListFooterComponent={
              postsQuery.isFetchingNextPage ? (
                <ActivityIndicator style={{ marginVertical: 18 }} color={COLORS.accentOrange} />
              ) : null
            }
          />
        )}
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}

function ProfileCard({ profile }: { profile: UserProfileResponse }) {
  const { user } = profile;
  const verified = isVerified(user.verificationStatus);

  return (
    <View style={styles.profileCard}>
      <Avatar name={user.fullName} uri={user.avatarUrl} size={68} role={user.role} />

      <View style={styles.nameRow}>
        <Text style={styles.name}>{displayName(user)}</Text>
        {verified && <BadgeCheck size={17} color={COLORS.accentOrange} fill={COLORS.accentOrange} />}
        <FacultyBadge role={user.role} size="md" />
      </View>
      <Text style={styles.statusLine}>{verificationLabel(user.verificationStatus)}</Text>

      {user.bio ? <Text style={styles.bio}>{user.bio}</Text> : null}

      <View style={styles.metaGrid}>
        <MetaItem label="Role" value={roleLabel(user.role)} />
        <MetaItem label="University" value={user.university.shortName ?? user.university.name ?? '-'} />
        <MetaItem label="Department" value={user.department?.name ?? user.department?.shortName ?? 'Not set'} />
        {user.role === 'FACULTY' ? (
          <MetaItem label="Designation" value={user.designation ? designationLabel(user.designation) : 'Not set'} />
        ) : (
          <MetaItem label="Branch" value={user.branch?.name ?? 'None'} />
        )}
        <MetaItem label="Graduation" value={user.graduationYear ? String(user.graduationYear) : 'Not set'} />
        <MetaItem
          label="Member since"
          value={new Date(user.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
        />
      </View>
    </View>
  );
}

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metaItem}>
      <Text style={styles.metaLabel}>{label}</Text>
      <Text style={styles.metaValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

/**
 * The Message action, driven entirely by the server's view of the relationship:
 *   conversation      -> open it
 *   none              -> write a first message, sent as a message request
 *   request_sent      -> "Request sent", nothing to create
 *   request_received  -> their message, with Accept / Reject
 *   request_declined  -> when they can try again
 */
function MessageAction({ profile, autoCompose }: { profile: UserProfileResponse; autoCompose: boolean }) {
  const router = useRouter();
  const { relationship, user, canMessage } = profile;
  const name = firstName(user.fullName);

  const createRequest = useCreateMessageRequest();
  const accept = useAcceptMessageRequest();
  const reject = useRejectMessageRequest();

  const [composing, setComposing] = useState(autoCompose);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const openChat = (conversationId: string) =>
    router.push({ pathname: '/chat/[id]', params: { id: conversationId } });

  if (relationship.status === 'conversation') {
    return (
      <TouchableOpacity
        style={styles.primaryBtn}
        activeOpacity={0.85}
        onPress={() => openChat(relationship.conversationId)}
        accessibilityRole="button"
      >
        <MessageCircle size={16} color={COLORS.whiteText} />
        <Text style={styles.primaryBtnText}>Message</Text>
      </TouchableOpacity>
    );
  }

  if (relationship.status === 'request_sent') {
    return (
      <View style={styles.stateCard}>
        <View style={styles.stateHeader}>
          <Clock size={15} color={COLORS.grantText} />
          <Text style={styles.stateTitle}>Request sent</Text>
        </View>
        <Text style={styles.stateBody}>
          {name} will see your message in their requests. You can chat once they accept.
        </Text>
      </View>
    );
  }

  if (relationship.status === 'request_declined') {
    return (
      <View style={styles.stateCard}>
        <View style={styles.stateHeader}>
          <ShieldAlert size={15} color={COLORS.grantText} />
          <Text style={styles.stateTitle}>Request declined</Text>
        </View>
        <Text style={styles.stateBody}>
          {name} declined your earlier request. You can ask again after{' '}
          {new Date(relationship.retryAfter).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}.
        </Text>
      </View>
    );
  }

  if (relationship.status === 'request_received') {
    const { request } = relationship;
    const busy = accept.isPending || reject.isPending;

    return (
      <View style={styles.requestCard}>
        <Text style={styles.requestLabel}>
          {name} wants to message you • {timeAgo(request.createdAt)}
        </Text>
        <Text style={styles.requestMessage}>{request.initialMessage}</Text>

        {error && <Text style={styles.errorText}>{error}</Text>}

        <View style={styles.requestActions}>
          <TouchableOpacity
            style={[styles.rejectBtn, busy && styles.disabled]}
            disabled={busy}
            activeOpacity={0.85}
            onPress={() => {
              setError(null);
              reject.mutate(request.id, {
                onError: (caught) =>
                  setError(caught instanceof ApiError ? caught.message : 'Could not reject the request.'),
              });
            }}
          >
            {reject.isPending ? (
              <ActivityIndicator size="small" color={COLORS.secondaryText} />
            ) : (
              <>
                <X size={15} color={COLORS.secondaryText} />
                <Text style={styles.rejectText}>Reject</Text>
              </>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.acceptBtn, busy && styles.disabled]}
            disabled={busy}
            activeOpacity={0.85}
            onPress={() => {
              setError(null);
              accept.mutate(request.id, {
                onSuccess: (result) => openChat(result.conversationId),
                onError: (caught) =>
                  setError(caught instanceof ApiError ? caught.message : 'Could not accept the request.'),
              });
            }}
          >
            {accept.isPending ? (
              <ActivityIndicator size="small" color={COLORS.whiteText} />
            ) : (
              <>
                <Check size={15} color={COLORS.whiteText} />
                <Text style={styles.acceptText}>Accept</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (relationship.status === 'self') return null;

  // status === 'none'
  if (!canMessage) {
    return (
      <View style={styles.stateCard}>
        <View style={styles.stateHeader}>
          <ShieldAlert size={15} color={COLORS.grantText} />
          <Text style={styles.stateTitle}>Messaging unavailable</Text>
        </View>
        <Text style={styles.stateBody}>
          Messaging is open between verified university members only.
        </Text>
      </View>
    );
  }

  if (!composing) {
    return (
      <TouchableOpacity
        style={styles.primaryBtn}
        activeOpacity={0.85}
        onPress={() => setComposing(true)}
        accessibilityRole="button"
      >
        <MessageCircle size={16} color={COLORS.whiteText} />
        <Text style={styles.primaryBtnText}>Message</Text>
      </TouchableOpacity>
    );
  }

  const sendRequest = () => {
    const message = draft.trim();
    if (!message || createRequest.isPending) return;

    setError(null);
    createRequest.mutate(
      { receiverId: user.id, message },
      {
        onSuccess: (result) => {
          setDraft('');
          // Someone else's action got there first: go where the server says instead.
          if (result.outcome === 'conversation_exists') openChat(result.conversationId);
        },
        onError: (caught) =>
          setError(caught instanceof ApiError ? caught.message : 'Could not send the request.'),
      },
    );
  };

  return (
    <View style={styles.composeCard}>
      <Text style={styles.composeTitle}>Send {name} a message request</Text>
      <Text style={styles.composeHint}>
        Your first message goes to their requests. Once they accept, you can chat freely.
      </Text>
      <TextInput
        style={styles.composeInput}
        placeholder={`Hi ${name}, ...`}
        placeholderTextColor={COLORS.mutedText}
        value={draft}
        onChangeText={setDraft}
        multiline
        maxLength={1000}
        autoFocus={autoCompose}
      />
      {error && <Text style={styles.errorText}>{error}</Text>}
      <View style={styles.composeActions}>
        <TouchableOpacity onPress={() => setComposing(false)} style={styles.cancelBtn} activeOpacity={0.85}>
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={sendRequest}
          disabled={!draft.trim() || createRequest.isPending}
          style={[styles.acceptBtn, (!draft.trim() || createRequest.isPending) && styles.disabled]}
          activeOpacity={0.85}
        >
          {createRequest.isPending ? (
            <ActivityIndicator size="small" color={COLORS.whiteText} />
          ) : (
            <>
              <Send size={14} color={COLORS.whiteText} />
              <Text style={styles.acceptText}>Send request</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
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
  headerTitle: {
    fontSize: 15,
    fontWeight: FONTS.bold as any,
    color: COLORS.darkText,
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 8,
  },
  listContent: { padding: 16, paddingBottom: 40 },
  profileCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 18,
    marginBottom: 12,
  },
  nameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: 12, rowGap: 4 },
  name: { fontSize: 19, fontWeight: FONTS.bold as any, color: COLORS.darkText, marginRight: 6 },
  statusLine: { fontSize: 12, color: COLORS.mutedText, marginTop: 3 },
  bio: { fontSize: 13, color: COLORS.secondaryText, marginTop: 10, lineHeight: 19 },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 16 },
  metaItem: { width: '50%', marginBottom: 12, paddingRight: 8 },
  metaLabel: {
    fontSize: 9.5,
    fontWeight: FONTS.bold as any,
    color: COLORS.mutedText,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  metaValue: { fontSize: 13, color: COLORS.darkText, fontWeight: FONTS.semibold as any, marginTop: 2 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primaryBrown,
    borderRadius: 14,
    paddingVertical: 13,
    marginBottom: 20,
  },
  primaryBtnText: { color: COLORS.whiteText, fontSize: 14, fontWeight: FONTS.bold as any },
  stateCard: {
    backgroundColor: COLORS.subCardBackground,
    borderWidth: 1,
    borderColor: '#F5DCA8',
    borderRadius: 14,
    padding: 14,
    marginBottom: 20,
  },
  stateHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stateTitle: { fontSize: 13.5, fontWeight: FONTS.bold as any, color: COLORS.grantText },
  stateBody: { fontSize: 12.5, color: COLORS.grantText, marginTop: 6, lineHeight: 18 },
  requestCard: {
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 14,
    padding: 14,
    marginBottom: 20,
  },
  requestLabel: { fontSize: 11.5, color: COLORS.mutedText, fontWeight: FONTS.semibold as any },
  requestMessage: { fontSize: 14, color: COLORS.darkText, marginTop: 8, lineHeight: 20 },
  requestActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 14 },
  rejectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    backgroundColor: COLORS.lightBeige,
    minWidth: 92,
    justifyContent: 'center',
  },
  rejectText: { fontSize: 12.5, fontWeight: FONTS.bold as any, color: COLORS.secondaryText },
  acceptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.primaryBrown,
    minWidth: 92,
    justifyContent: 'center',
  },
  acceptText: { fontSize: 12.5, fontWeight: FONTS.bold as any, color: COLORS.whiteText },
  disabled: { opacity: 0.45 },
  composeCard: {
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 14,
    padding: 14,
    marginBottom: 20,
  },
  composeTitle: { fontSize: 14, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  composeHint: { fontSize: 12, color: COLORS.mutedText, marginTop: 4, lineHeight: 17 },
  composeInput: {
    marginTop: 12,
    minHeight: 80,
    maxHeight: 160,
    backgroundColor: '#FCFAF7',
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: COLORS.darkText,
    textAlignVertical: 'top',
  },
  composeActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 12 },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 9, justifyContent: 'center' },
  cancelText: { fontSize: 12.5, fontWeight: FONTS.bold as any, color: COLORS.mutedText },
  errorText: { fontSize: 12, color: '#B23A3A', marginTop: 8 },
  sectionTitle: { fontSize: 15, fontWeight: FONTS.bold as any, color: COLORS.darkText, marginBottom: 12 },
});
