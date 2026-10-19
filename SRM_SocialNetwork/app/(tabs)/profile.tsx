import { useRouter } from 'expo-router';
import {
  BadgeCheck,
  CalendarDays,
  ChevronRight,
  FileText,
  LogOut,
  Mail,
  PencilLine,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react-native';
import { FlashList } from '@shopify/flash-list';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Avatar } from '../../components/Avatar';
import { AdminBadge } from '../../components/AdminBadge';
import { ConnectionStats } from '../../components/ConnectionUI';
import { FacultyBadge } from '../../components/FacultyBadge';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { ProfileCardSkeleton } from '../../components/ListSkeletons';
import { FeedPostCard } from '../../components/PostCard';
import { LoadMoreSkeleton, PostCardSkeleton } from '../../components/PostSkeletons';
import { LibraryDocumentSheet } from '../../components/LibraryDocumentSheet';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import { useNavbarScroll } from '../../context/ScrollContext';
import { useConnectionSummary } from '../../hooks/useConnections';
import { useDeletePost, useFeed } from '../../hooks/useFeed';
import { useMyUploads, useRemoveUpload } from '../../hooks/useLibrary';
import { useManualRefresh } from '../../hooks/useManualRefresh';
import {
  designationLabel,
  displayName,
  formatDateOnly,
  genderLabel,
  isVerified,
  roleLabel,
  verificationLabel,
} from '../../lib/format';
import { toast } from '../../lib/toast';
import type { LibraryDocument, Post } from '../../types';
import { useTheme } from '../../theme';

/** Room for the floating tab bar at the bottom. */
const LIST_PADDING = { padding: 16, paddingBottom: 110 };

/**
 * The profile shows two different things in one list - what you wrote, and what you shared
 * with UniLearn's library. They are different shapes from different services, so the list is
 * fed a tagged row rather than one being bent into the other.
 */
type ProfileRow = { row: 'post'; post: Post } | { row: 'upload'; upload: LibraryDocument };

type ProfileTab = 'posts' | 'uploads';

/** One shared empty array, so "no uploads yet" is a stable reference across renders. */
const EMPTY_UPLOADS: LibraryDocument[] = [];

export default function ProfileScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { user, signOut, refreshUser } = useAuth();
  const { onScrollHandler } = useNavbarScroll();
  const deletePost = useDeletePost();

  const {
    posts,
    isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useFeed({ authorId: user?.id ?? null, section: 'ALL', live: false });
  const summary = useConnectionSummary(!!user);

  const [tab, setTab] = useState<ProfileTab>('posts');
  /** Held by identity, like the shelf does, so a rating re-write is not shown stale. */
  const [openUploadId, setOpenUploadId] = useState<string | null>(null);
  const uploads = useMyUploads(!!user);
  const removeUpload = useRemoveUpload();

  const pullToRefresh = useManualRefresh(() =>
    Promise.all([refetch(), refreshUser(), summary.refetch(), uploads.refetch()]),
  );

  const openPost = useCallback(
    (post: Post) => router.push({ pathname: '/comments', params: { postId: post.id } }),
    [router],
  );
  const deleteMutate = deletePost.mutate;
  const removePost = useCallback(
    (postId: string) => deleteMutate(postId, { onSuccess: () => toast.success('Post deleted') }),
    [deleteMutate],
  );
  const deletingId = deletePost.isPending ? deletePost.variables : undefined;

  const removeUploadMutate = removeUpload.mutate;
  const takeDownUpload = useCallback(
    (document: LibraryDocument) => {
      Alert.alert(
        'Remove this upload?',
        'It disappears from the library for everyone, and the PDF is deleted from Drive. This cannot be undone.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Remove',
            style: 'destructive',
            onPress: () =>
              removeUploadMutate(document.id, {
                onSuccess: () => toast.success('Removed', 'Your upload and its file are gone.'),
                onError: () => toast.error('Could not remove it', 'Try again in a moment.'),
              }),
          },
        ],
      );
    },
    [removeUploadMutate],
  );

  const handleSignOut = useCallback(() => {
    Alert.alert('Sign out', 'This ends your session on this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);
  }, [signOut]);

  // `uploads.data` itself, not a defaulted copy: `?? []` would be a new array every render
  // and defeat both memos below.
  const uploadData = uploads.data;
  const uploadRows = uploadData ?? EMPTY_UPLOADS;

  const rows = useMemo<ProfileRow[]>(
    () =>
      tab === 'posts'
        ? posts.map((post) => ({ row: 'post', post }) as const)
        : (uploadData ?? EMPTY_UPLOADS).map((upload) => ({ row: 'upload', upload }) as const),
    [tab, posts, uploadData],
  );

  const openUpload = useMemo(
    () => (uploadData ?? EMPTY_UPLOADS).find((document) => document.id === openUploadId) ?? null,
    [uploadData, openUploadId],
  );

  if (!user) {
    return (
      <SafeAreaView className="bg-background flex-1 p-4">
        <ProfileCardSkeleton />
        <PostCardSkeleton />
      </SafeAreaView>
    );
  }

  const verified = isVerified(user.verificationStatus);

  const renderRow = ({ item }: { item: ProfileRow }) =>
    item.row === 'post' ? (
      <FeedPostCard
        post={item.post}
        authorLink={false}
        onOpen={openPost}
        onDelete={removePost}
        deleting={item.post.id === deletingId}
      />
    ) : (
      <UploadRowCard
        document={item.upload}
        onOpen={() => setOpenUploadId(item.upload.id)}
        onRemove={takeDownUpload}
      />
    );

  return (
    <SafeAreaView className="bg-background flex-1">
      <KeyboardAvoidingWrapper>
        <FlashList
          data={rows}
          keyExtractor={(item) => (item.row === 'post' ? item.post.id : `upload-${item.upload.id}`)}
          renderItem={renderRow}
          // Recycling reuses a cell across items, so a post must never be handed an upload's
          // component: the tag is part of the type, not just the post's own kind.
          getItemType={(item) => (item.row === 'post' ? `post-${item.post.type}` : 'upload')}
          onScroll={onScrollHandler}
          scrollEventThrottle={16}
          contentContainerStyle={LIST_PADDING}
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
            // Only the posts list pages; "Your uploads" is one person's own uploads, which is
            // a short list the server returns whole.
            if (tab === 'posts' && hasNextPage && !isFetchingNextPage) void fetchNextPage();
          }}
          ListHeaderComponent={
            <View>
              <Card
                className={cn(
                  'mb-5 gap-0 overflow-hidden rounded-3xl p-0',
                  user.isAdmin && 'border-admin-border border-[1.5px]',
                )}
              >
                {/* Decorative cover band; the avatar overlaps it on a card-coloured ring. */}
                <LinearGradient
                  colors={user.isAdmin ? [colors.adminGlow, colors.adminSoft] : [colors.brandSoft, colors.unilifeSoft]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ height: 84 }}
                  pointerEvents="none"
                />
                <View className="px-[18px] pb-[18px]">
                  <View className="-mt-10 flex-row items-end justify-between">
                    <View className="bg-card rounded-full p-1">
                      <Avatar
                        name={user.fullName}
                        uri={user.avatarUrl}
                        preset={user.avatarPreset}
                        size={80}
                        role={user.role}
                        admin={user.isAdmin}
                      />
                    </View>

                    <View className="flex-row items-center gap-2 pb-1">
                      <Button
                        variant="secondary"
                        size="xs"
                        onPress={() => router.push('/edit-profile')}
                        accessibilityLabel="Edit profile"
                        className="border-border h-8 rounded-full border px-3"
                      >
                        <PencilLine size={14} color={colors.primary} />
                        <Text className="text-primary text-xs font-bold">Edit profile</Text>
                      </Button>
                      <Button
                        variant="destructive-outline"
                        size="xs"
                        onPress={handleSignOut}
                        className="h-8 rounded-full border-destructive/30 bg-destructive-soft px-3"
                      >
                        <LogOut size={15} color={colors.destructive} />
                        <Text className="text-xs font-bold">Sign out</Text>
                      </Button>
                    </View>
                  </View>

                  <View className="mt-3 flex-row flex-wrap items-center gap-y-1">
                    <Text className="mr-1.5 text-[22px] font-extrabold tracking-tight">{displayName(user)}</Text>
                    {verified && <BadgeCheck size={17} color={colors.brand} fill={colors.brand} />}
                    <FacultyBadge role={user.role} size="md" />
                    <AdminBadge isAdmin={user.isAdmin} size="md" />
                  </View>

                  <View className="mt-1 flex-row items-center">
                    <Mail size={13} color={colors.mutedForeground} />
                    <Text className="text-muted-foreground ml-1.5 text-[12.5px]">{user.email}</Text>
                  </View>

                  {user.bio ? <Text className="mt-2.5 text-[13px] leading-[19px] text-subtle">{user.bio}</Text> : null}

                  {summary.data ? <ConnectionStats count={summary.data.connectionCount} /> : null}

                  {user.needsDateOfBirth ? (
                    // Date of birth became required for students after this account registered.
                    <Button
                      variant="secondary"
                      className="mt-3.5 h-auto justify-start rounded-2xl border border-notice-border bg-notice px-3.5 py-3"
                      onPress={() => router.push('/edit-profile')}
                      accessibilityLabel="Add your date of birth"
                    >
                      <CalendarDays size={16} color={colors.noticeForeground} />
                      <View className="flex-1">
                        <Text className="text-[13px] font-bold text-notice-foreground">Add your date of birth</Text>
                        <Text className="mt-0.5 text-[11.5px] font-normal text-notice-foreground">
                          Required for student profiles. Kept private.
                        </Text>
                      </View>
                      <ChevronRight size={16} color={colors.noticeForeground} />
                    </Button>
                  ) : null}

                  <Separator className="bg-border/60 my-4" />

                  <View className="flex-row flex-wrap">
                    <MetaItem label="Role" value={roleLabel(user.role)} />
                    <MetaItem label="University" value={user.university.shortName ?? user.university.name ?? '-'} />
                    <MetaItem label="Department" value={user.department?.name ?? user.department?.shortName ?? 'Not set'} />
                    {user.role === 'FACULTY' ? (
                      <MetaItem
                        label="Designation"
                        value={user.designation ? designationLabel(user.designation) : 'Not set'}
                      />
                    ) : (
                      <MetaItem label="Branch" value={user.branch?.name ?? 'None'} />
                    )}
                    <MetaItem label="Date of birth" value={user.dateOfBirth ? formatDateOnly(user.dateOfBirth) : 'Not set'} />
                    <MetaItem label="Gender" value={user.gender ? genderLabel(user.gender) : 'Not set'} />
                    <MetaItem
                      label="Signed in with"
                      value={user.authProviders.map((p) => p.toLowerCase()).join(', ') || '-'}
                    />
                    <MetaItem
                      label="Member since"
                      value={new Date(user.createdAt).toLocaleDateString(undefined, {
                        month: 'short',
                        year: 'numeric',
                      })}
                    />
                  </View>

                  <Badge
                    className={cn(
                      'gap-1.5 self-start px-3 py-1.5',
                      verified ? 'border-success/30 bg-success-soft' : 'border-notice-border bg-notice',
                    )}
                  >
                    {!verified && <ShieldAlert size={13} color={colors.noticeForeground} />}
                    <Text className={cn('text-[11.5px] font-bold', verified ? 'text-success' : 'text-notice-foreground')}>
                      {verificationLabel(user.verificationStatus)}
                    </Text>
                  </Badge>
                </View>
              </Card>

              {/*
                Two things of yours live here now, so the heading became a switch. Counts sit
                on each side: "Your uploads (0)" answers the question before it is tapped,
                which a bare label does not.
              */}
              <View className="mb-3 flex-row gap-2" accessibilityRole="tablist">
                <ProfileTabButton
                  label="Your posts"
                  count={posts.length}
                  showCount={!isLoading && !isError}
                  selected={tab === 'posts'}
                  onPress={() => setTab('posts')}
                />
                <ProfileTabButton
                  label="Your uploads"
                  count={uploadRows.length}
                  // Only once the list actually arrived. While it is loading, or if the
                  // uploads store is unreachable, a "0" would be a claim we cannot make.
                  showCount={uploads.isSuccess}
                  selected={tab === 'uploads'}
                  onPress={() => setTab('uploads')}
                />
              </View>
            </View>
          }
          // The floating tab bar overlays the last ~130px of this screen, so an empty state
          // tall enough to reach it needs room to be scrolled clear of it. LIST_PADDING
          // covers a list of cards; this covers the empty state, which is one tall child.
          ListEmptyComponent={
            <View className="pb-24">
            {tab === 'posts' ? (
              isLoading ? (
                <PostCardSkeleton />
              ) : isError ? (
                <ErrorState error={error} onRetry={() => void refetch()} />
              ) : (
                <EmptyState
                  title="You have not posted anything yet"
                  subtitle={
                    verified
                      ? 'Anything you post shows up here.'
                      : 'Posting unlocks once your university email is verified.'
                  }
                />
              )
            ) : uploads.isLoading ? (
              <PostCardSkeleton />
            ) : uploads.isError ? (
              <ErrorState error={uploads.error} onRetry={() => void uploads.refetch()} />
            ) : (
              <EmptyState
                icon={<FileText size={28} color={colors.mutedForeground} />}
                title="You have not shared anything yet"
                subtitle="Notes and past papers you share with UniLearn's library show up here."
              />
            )}
            </View>
          }
          ListFooterComponent={tab === 'posts' && isFetchingNextPage ? <LoadMoreSkeleton /> : null}
        />
      </KeyboardAvoidingWrapper>

      {/* The same sheet the shelf opens, so a document reads identically wherever it is tapped. */}
      <LibraryDocumentSheet
        visible={openUploadId !== null}
        document={openUpload}
        onClose={() => setOpenUploadId(null)}
      />
    </SafeAreaView>
  );
}

/** One side of the Posts / Uploads switch. */
function ProfileTabButton({
  label,
  count,
  showCount,
  selected,
  onPress,
}: {
  label: string;
  count: number;
  showCount: boolean;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={showCount ? `${label}, ${count}` : label}
      className={cn(
        'flex-row items-center gap-1.5 rounded-full border px-3.5 py-2 active:opacity-80',
        selected ? 'bg-primary border-primary' : 'bg-card border-border',
      )}
    >
      <Text
        className={cn('text-[13px] font-bold', selected ? 'text-primary-foreground' : 'text-muted-foreground')}
      >
        {label}
      </Text>
      {showCount ? (
        <Text
          className={cn('text-[12px] font-bold', selected ? 'text-primary-foreground' : 'text-muted-foreground')}
        >
          {count}
        </Text>
      ) : null}
    </Pressable>
  );
}

/**
 * One of your uploads, as a row. Deliberately not the shelf's card: there it is one of a grid
 * of things to choose between, here it is a list of your own, so it reads as a line of text
 * with its state beside it rather than a tile with a Download button.
 */
function UploadRowCard({
  document,
  onOpen,
  onRemove,
}: {
  document: LibraryDocument;
  onOpen: () => void;
  onRemove: (document: LibraryDocument) => void;
}) {
  const { colors } = useTheme();
  const semester = document.semesters.length > 0 ? `Semester ${document.semesters.join(', ')}` : 'Not labelled';

  return (
    <View className="bg-card border-border mb-3 flex-row items-center rounded-2xl border p-3">
      <Pressable className="flex-1 active:opacity-70" onPress={onOpen} accessibilityRole="button">
        <View className="flex-row items-center gap-1.5">
          <Badge className="bg-unilearn-soft border-unilearn-border gap-0 px-2 py-0.5">
            <Text className="text-unilearn text-[10px] font-bold">
              {document.kind === 'notes' ? 'Notes' : 'PYQ'}
            </Text>
          </Badge>
          <Text className="text-muted-foreground shrink text-[10.5px] font-semibold" numberOfLines={1}>
            {semester}
          </Text>
        </View>

        <Text className="mt-1.5 text-[14px] font-bold" numberOfLines={2}>
          {document.title}
        </Text>

        <View className="mt-1 flex-row items-center gap-1.5">
          {document.verified ? <ShieldCheck size={11} color={colors.success} /> : null}
          <Text className="text-muted-foreground text-[10.5px]" numberOfLines={1}>
            {document.verified ? `Verified by ${document.verifications}` : 'Not verified yet'}
            {document.downloads > 0 ? ` • ${document.downloads} downloads` : ''}
          </Text>
        </View>
      </Pressable>

      {/* Your own upload is always yours to take down. */}
      {document.canRemove ? (
        <Pressable
          className="border-border ml-2 rounded-xl border p-2 active:opacity-80"
          onPress={() => onRemove(document)}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${document.title}`}
        >
          <Trash2 size={15} color={colors.mutedForeground} />
        </Pressable>
      ) : null}
    </View>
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
