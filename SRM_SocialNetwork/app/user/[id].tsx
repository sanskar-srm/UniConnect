import { useLocalSearchParams, useRouter } from 'expo-router';
import { BadgeCheck, Check, Clock, MessageCircle, Send, ShieldAlert, X } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { FlatList, Platform, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Textarea } from '@/components/ui/textarea';
import { Avatar } from '../../components/Avatar';
import { AdminBadge } from '../../components/AdminBadge';
import { ConnectButton, ConnectionNote, ConnectionStats, PROFILE_ACTION } from '../../components/ConnectionUI';
import { FacultyBadge } from '../../components/FacultyBadge';
import { ScreenHeader } from '../../components/ScreenHeader';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { useRevealFocusedInput } from '../../components/KeyboardAwareScrollView';
import { ProfileCardSkeleton } from '../../components/ListSkeletons';
import { FeedPostCard } from '../../components/PostCard';
import { LoadMoreSkeleton, PostCardSkeleton } from '../../components/PostSkeletons';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import {
  useAcceptMessageRequest,
  useCreateMessageRequest,
  useRejectMessageRequest,
} from '../../hooks/useChat';
import { useFeed } from '../../hooks/useFeed';
import { useUserProfile } from '../../hooks/useUsers';
import { useManualRefresh } from '../../hooks/useManualRefresh';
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
import { useTheme } from '../../theme';

export default function UserProfileScreen() {
  const { colors } = useTheme();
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

  const postsQuery = useFeed({ authorId: id ?? null, section: 'ALL', live: false });
  const pullToRefresh = useManualRefresh(() => Promise.all([profileQuery.refetch(), postsQuery.refetch()]));
  const openPost = useCallback(
    (post: Post) => router.push({ pathname: '/comments', params: { postId: post.id } }),
    [router],
  );
  // The message-request composer sits in the list header; keep it above the keyboard.
  const { ref: listRef, scrollProps } = useRevealFocusedInput();

  if (isSelf) return null;

  const renderPost = ({ item }: { item: Post }) => (
    <FeedPostCard post={item} authorLink={false} onOpen={openPost} />
  );

  return (
    <SafeAreaView className="bg-background flex-1">
      <ScreenHeader title={profile ? displayName(profile.user) : 'Profile'} onBack={() => router.back()} />

      <KeyboardAvoidingWrapper keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
        {profileQuery.isLoading ? (
          <View className="p-4">
            <ProfileCardSkeleton ownActions={false} messageButton />
            <PostCardSkeleton />
          </View>
        ) : profileQuery.isError || !profile ? (
          <ErrorState error={profileQuery.error} onRetry={() => void profileQuery.refetch()} />
        ) : (
          <FlatList
            ref={listRef}
            {...scrollProps}
            data={postsQuery.posts}
            keyExtractor={(item) => item.id}
            renderItem={renderPost}
            contentContainerClassName="p-4 pb-10"
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={pullToRefresh.refreshing}
                onRefresh={pullToRefresh.onRefresh}
                tintColor={colors.brand}
                colors={[colors.brand]}
              />
            }
            onEndReachedThreshold={0.4}
            onEndReached={() => {
              if (postsQuery.hasNextPage && !postsQuery.isFetchingNextPage) void postsQuery.fetchNextPage();
            }}
            ListHeaderComponent={
              <View>
                <ProfileCard profile={profile} />
                <ProfileActions profile={profile} autoCompose={compose === '1'} />
                <Text className="mb-3 text-[15px] font-bold">Posts</Text>
              </View>
            }
            ListEmptyComponent={
              postsQuery.isLoading ? (
                <PostCardSkeleton />
              ) : postsQuery.isError ? (
                <ErrorState error={postsQuery.error} onRetry={() => void postsQuery.refetch()} />
              ) : (
                <EmptyState
                  title="No posts to show"
                  subtitle={`${firstName(profile.user.fullName)} has not posted in your university feed.`}
                />
              )
            }
            ListFooterComponent={postsQuery.isFetchingNextPage ? <LoadMoreSkeleton /> : null}
          />
        )}
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}

function ProfileCard({ profile }: { profile: UserProfileResponse }) {
  const { colors } = useTheme();
  const { user } = profile;
  const verified = isVerified(user.verificationStatus);

  return (
    <Card
      className={cn('mb-3 gap-0 overflow-hidden rounded-3xl p-0', user.isAdmin && 'border-admin-border border-[1.5px]')}
    >
      {/* Decorative cover band; faculty get the faculty tint, matching their badge and ring. */}
      <LinearGradient
        colors={
          user.isAdmin
            ? [colors.adminGlow, colors.adminSoft]
            : user.role === 'FACULTY'
              ? [colors.facultySoft, colors.brandSoft]
              : [colors.brandSoft, colors.unilearnSoft]
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ height: 84 }}
        pointerEvents="none"
      />
      <View className="px-[18px] pb-[18px]">
        <View className="-mt-10 flex-row">
          <View className="bg-card rounded-full p-1">
            <Avatar name={user.fullName} uri={user.avatarUrl} size={80} role={user.role} admin={user.isAdmin} />
          </View>
        </View>

        <View className="mt-3 flex-row flex-wrap items-center gap-y-1">
          <Text className="mr-1.5 text-[22px] font-extrabold tracking-tight">{displayName(user)}</Text>
          {verified && <BadgeCheck size={17} color={colors.brand} fill={colors.brand} />}
          <FacultyBadge role={user.role} size="md" />
          <AdminBadge isAdmin={user.isAdmin} size="md" />
        </View>
        <Text className="text-muted-foreground mt-1 text-xs">{verificationLabel(user.verificationStatus)}</Text>

        {user.bio ? <Text className="mt-2.5 text-[13px] leading-[19px] text-subtle">{user.bio}</Text> : null}

        {profile.connectionCount ? (
          <ConnectionStats count={profile.connectionCount} mutual={profile.mutualConnections} userId={user.id} />
        ) : null}

        <Separator className="bg-border/60 my-4" />

        <View className="flex-row flex-wrap">
          <MetaItem label="Role" value={roleLabel(user.role)} />
          <MetaItem label="University" value={user.university.shortName ?? user.university.name ?? '-'} />
          <MetaItem label="Department" value={user.department?.name ?? user.department?.shortName ?? 'Not set'} />
          {user.role === 'FACULTY' ? (
            <MetaItem label="Designation" value={user.designation ? designationLabel(user.designation) : 'Not set'} />
          ) : (
            <MetaItem label="Branch" value={user.branch?.name ?? 'None'} />
          )}
          <MetaItem
            label="Member since"
            value={new Date(user.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
          />
        </View>
      </View>
    </Card>
  );
}

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <View className="mb-3 w-1/2 pr-2">
      <Text className="text-muted-foreground text-[9.5px] font-bold uppercase tracking-[0.6px]">{label}</Text>
      <Text className="mt-0.5 text-[13px] font-semibold" numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

/** A tinted notice card for the relationship states that have nothing to press. */
function StateCard({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <View className="mb-5 rounded-2xl border border-notice-border bg-notice p-3.5">
      <View className="flex-row items-center gap-1.5">
        {icon}
        <Text className="text-[13.5px] font-bold text-notice-foreground">{title}</Text>
      </View>
      <Text className="mt-1.5 text-[12.5px] leading-[18px] text-notice-foreground">{children}</Text>
    </View>
  );
}

/**
 * Connect and Message, side by side. They are independent: being connected does not open a
 * chat - a first message still goes through a message request, exactly as before.
 */
function ProfileActions({ profile, autoCompose }: { profile: UserProfileResponse; autoCompose: boolean }) {
  const { colors } = useTheme();
  const router = useRouter();
  const { relationship, user, canMessage } = profile;
  const [composing, setComposing] = useState(autoCompose);
  // Servers from before connections send no connection state: Message only, as it was.
  const connection = profile.connection ?? null;
  const canConnect = profile.canConnect ?? false;

  const onMessage =
    relationship.status === 'conversation'
      ? () => router.push({ pathname: '/chat/[id]', params: { id: relationship.conversationId } })
      : relationship.status === 'none' && canMessage
        ? () => setComposing(true)
        : null;

  return (
    <View>
      <View className="mb-5 flex-row gap-2.5">
        {connection ? <ConnectButton user={user} state={connection} canConnect={canConnect} /> : null}
        <Button
          variant={connection ? 'secondary' : 'default'}
          className={cn(PROFILE_ACTION, connection && 'border-border border')}
          onPress={onMessage ?? undefined}
          disabled={!onMessage}
          accessibilityLabel="Message"
        >
          <MessageCircle size={16} color={connection ? colors.primary : colors.primaryForeground} />
          <Text className={cn('font-bold', connection && 'text-primary')}>Message</Text>
        </Button>
      </View>
      {connection ? <ConnectionNote user={user} state={connection} canConnect={canConnect} /> : null}
      <MessageAction profile={profile} composing={composing} setComposing={setComposing} />
    </View>
  );
}

/**
 * What the Message button cannot say on its own, driven by the server's view of the relationship:
 *   conversation      -> nothing (the button opens it)
 *   none              -> the first-message composer, sent as a message request
 *   request_sent      -> "Request sent", nothing to create
 *   request_received  -> their message, with Accept / Reject
 *   request_declined  -> when they can try again
 */
function MessageAction({
  profile,
  composing,
  setComposing,
}: {
  profile: UserProfileResponse;
  composing: boolean;
  setComposing: (composing: boolean) => void;
}) {
  const { colors } = useTheme();
  const router = useRouter();
  const { relationship, user, canMessage } = profile;
  const name = firstName(user.fullName);

  const createRequest = useCreateMessageRequest();
  const accept = useAcceptMessageRequest();
  const reject = useRejectMessageRequest();

  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const openChat = (conversationId: string) =>
    router.push({ pathname: '/chat/[id]', params: { id: conversationId } });

  if (relationship.status === 'conversation') return null;

  if (relationship.status === 'request_sent') {
    return (
      <StateCard icon={<Clock size={15} color={colors.noticeForeground} />} title="Request sent">
        {name} will see your message in their requests. You can chat once they accept.
      </StateCard>
    );
  }

  if (relationship.status === 'request_declined') {
    return (
      <StateCard icon={<ShieldAlert size={15} color={colors.noticeForeground} />} title="Request declined">
        {name} declined your earlier request. You can ask again after{' '}
        {new Date(relationship.retryAfter).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}.
      </StateCard>
    );
  }

  if (relationship.status === 'request_received') {
    const { request } = relationship;
    const busy = accept.isPending || reject.isPending;

    return (
      <Card className="mb-5 gap-0 rounded-2xl p-3.5">
        <Text className="text-muted-foreground text-[11.5px] font-semibold">
          {name} wants to message you • {timeAgo(request.createdAt)}
        </Text>
        <Text className="mt-2 text-sm leading-5">{request.initialMessage}</Text>

        {error && <Text className="text-destructive mt-2 text-xs">{error}</Text>}

        <View className="mt-3.5 flex-row justify-end gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            className="border-border min-w-[92px] border"
            disabled={busy}
            loading={reject.isPending}
            onPress={() => {
              setError(null);
              reject.mutate(request.id, {
                onError: (caught) =>
                  setError(caught instanceof ApiError ? caught.message : 'Could not reject the request.'),
              });
            }}
          >
            <X size={15} color={colors.subtleForeground} />
            <Text className="text-[12.5px] font-bold text-subtle">Reject</Text>
          </Button>
          <Button
            size="sm"
            className="min-w-[92px]"
            disabled={busy}
            loading={accept.isPending}
            onPress={() => {
              setError(null);
              accept.mutate(request.id, {
                onSuccess: (result) => openChat(result.conversationId),
                onError: (caught) =>
                  setError(caught instanceof ApiError ? caught.message : 'Could not accept the request.'),
              });
            }}
          >
            <Check size={15} color={colors.primaryForeground} />
            <Text className="text-[12.5px] font-bold">Accept</Text>
          </Button>
        </View>
      </Card>
    );
  }

  if (relationship.status === 'self') return null;

  // status === 'none'
  if (!canMessage) {
    return (
      <StateCard icon={<ShieldAlert size={15} color={colors.noticeForeground} />} title="Messaging unavailable">
        Messaging is open between verified university members only.
      </StateCard>
    );
  }

  if (!composing) return null;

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
        onError: (caught) => setError(caught instanceof ApiError ? caught.message : 'Could not send the request.'),
      },
    );
  };

  return (
    <Card className="mb-5 gap-0 rounded-2xl p-3.5">
      <Text className="text-sm font-bold">Send {name} a message request</Text>
      <Text className="text-muted-foreground mt-1 text-xs leading-[17px]">
        Your first message goes to their requests. Once they accept, you can chat freely.
      </Text>
      <Textarea
        className="mt-3 max-h-40 min-h-20 rounded-xl bg-background text-[13.5px]"
        placeholder={`Hi ${name}, ...`}
        placeholderTextColor={colors.mutedForeground}
        value={draft}
        onChangeText={setDraft}
        maxLength={1000}
        autoFocus
      />
      {error && <Text className="text-destructive mt-2 text-xs">{error}</Text>}
      <View className="mt-3 flex-row justify-end gap-2.5">
        <Button variant="ghost" size="sm" onPress={() => setComposing(false)}>
          <Text className="text-muted-foreground text-[12.5px] font-bold">Cancel</Text>
        </Button>
        <Button
          size="sm"
          className="min-w-[92px]"
          onPress={sendRequest}
          disabled={!draft.trim()}
          loading={createRequest.isPending}
        >
          <Send size={14} color={colors.primaryForeground} />
          <Text className="text-[12.5px] font-bold">Send request</Text>
        </Button>
      </View>
    </Card>
  );
}
