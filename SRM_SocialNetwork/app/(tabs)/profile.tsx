import { useRouter } from 'expo-router';
import { BadgeCheck, CalendarDays, ChevronRight, LogOut, Mail, PencilLine, ShieldAlert } from 'lucide-react-native';
import { FlashList } from '@shopify/flash-list';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback } from 'react';
import { Alert, RefreshControl, View } from 'react-native';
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
import { EmptyState, ErrorState } from '../../components/StateViews';
import { useAuth } from '../../context/AuthContext';
import { useNavbarScroll } from '../../context/ScrollContext';
import { useConnectionSummary } from '../../hooks/useConnections';
import { useDeletePost, useFeed } from '../../hooks/useFeed';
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
import type { Post } from '../../types';
import { useTheme } from '../../theme';

/** Room for the floating tab bar at the bottom. */
const LIST_PADDING = { padding: 16, paddingBottom: 110 };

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
  const pullToRefresh = useManualRefresh(() => Promise.all([refetch(), refreshUser(), summary.refetch()]));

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

  const handleSignOut = useCallback(() => {
    Alert.alert('Sign out', 'This ends your session on this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);
  }, [signOut]);

  if (!user) {
    return (
      <SafeAreaView className="bg-background flex-1 p-4">
        <ProfileCardSkeleton />
        <PostCardSkeleton />
      </SafeAreaView>
    );
  }

  const verified = isVerified(user.verificationStatus);

  const renderPost = ({ item }: { item: Post }) => (
    <FeedPostCard
      post={item}
      authorLink={false}
      onOpen={openPost}
      onDelete={removePost}
      deleting={item.id === deletingId}
    />
  );

  return (
    <SafeAreaView className="bg-background flex-1">
      <KeyboardAvoidingWrapper>
        <FlashList
          data={posts}
          keyExtractor={(item) => item.id}
          renderItem={renderPost}
          getItemType={(item) => item.type}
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
            if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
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

              <Text accessibilityRole="header" className="mb-3 text-[17px] font-extrabold tracking-tight">
                Your posts
              </Text>
            </View>
          }
          ListEmptyComponent={
            isLoading ? (
              <PostCardSkeleton />
            ) : isError ? (
              <ErrorState error={error} onRetry={() => void refetch()} />
            ) : (
              <EmptyState
                title="You have not posted yet"
                subtitle={
                  verified ? 'Anything you post shows up here.' : 'Posting unlocks once your university email is verified.'
                }
              />
            )
          }
          ListFooterComponent={isFetchingNextPage ? <LoadMoreSkeleton /> : null}
        />
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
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
