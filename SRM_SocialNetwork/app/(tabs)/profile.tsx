import { useRouter } from 'expo-router';
import { BadgeCheck, LogOut, Mail, PencilLine, ShieldAlert } from 'lucide-react-native';
import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '../../components/Avatar';
import { FacultyBadge } from '../../components/FacultyBadge';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { PostCard } from '../../components/PostCard';
import { EmptyState, ErrorState, LoadingState } from '../../components/StateViews';
import { COLORS, FONTS } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { useNavbarScroll } from '../../context/ScrollContext';
import { useDeletePost, useFeed } from '../../hooks/useFeed';
import {
  designationLabel,
  displayName,
  formatDateOnly,
  genderLabel,
  isVerified,
  roleLabel,
  verificationLabel,
} from '../../lib/format';
import type { Post } from '../../types';

export default function ProfileScreen() {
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
    isRefetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useFeed({ authorId: user?.id ?? null, live: false });

  const handleSignOut = useCallback(() => {
    Alert.alert('Sign out', 'This ends your session on this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);
  }, [signOut]);

  if (!user) return <LoadingState label="Loading profile..." />;

  const verified = isVerified(user.verificationStatus);

  const renderPost = ({ item }: { item: Post }) => (
    <PostCard
      authorLink={false}
      post={item}
      onComment={() => router.push({ pathname: '/comments', params: { postId: item.id } })}
      onPress={() => router.push({ pathname: '/comments', params: { postId: item.id } })}
      onShare={() =>
        void Share.share({ message: `${item.author.fullName} on UniConnect:\n\n${item.content}` })
      }
      onDelete={() => deletePost.mutate(item.id)}
      deleting={deletePost.isPending && deletePost.variables === item.id}
    />
  );

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingWrapper>
        <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        renderItem={renderPost}
        onScroll={onScrollHandler}
        scrollEventThrottle={16}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching && !isFetchingNextPage}
            onRefresh={() => {
              void refetch();
              void refreshUser();
            }}
            tintColor={COLORS.accentOrange}
            colors={[COLORS.accentOrange]}
          />
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
        }}
        ListHeaderComponent={
          <View>
            <View style={styles.profileCard}>
              <View style={styles.profileTop}>
                <Avatar name={user.fullName} uri={user.avatarUrl} size={68} role={user.role} />

                <View style={styles.profileActions}>
                  <TouchableOpacity
                    onPress={() => router.push('/edit-profile')}
                    style={styles.editBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Edit profile"
                  >
                    <PencilLine size={14} color={COLORS.primaryBrown} />
                    <Text style={styles.editText}>Edit profile</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={handleSignOut} style={styles.signOutBtn}>
                    <LogOut size={15} color="#B23A3A" />
                    <Text style={styles.signOutText}>Sign out</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.nameRow}>
                <Text style={styles.name}>{displayName(user)}</Text>
                {verified && (
                  <BadgeCheck size={17} color={COLORS.accentOrange} fill={COLORS.accentOrange} />
                )}
                <FacultyBadge role={user.role} size="md" />
              </View>

              <View style={styles.emailRow}>
                <Mail size={13} color={COLORS.mutedText} />
                <Text style={styles.email}>{user.email}</Text>
              </View>

              {user.bio ? <Text style={styles.bio}>{user.bio}</Text> : null}

              <View style={styles.metaGrid}>
                <MetaItem label="Role" value={roleLabel(user.role)} />
                <MetaItem
                  label="University"
                  value={user.university.shortName ?? user.university.name ?? '-'}
                />
                <MetaItem label="Department" value={user.department?.name ?? user.department?.shortName ?? 'Not set'} />
                {user.role === 'FACULTY' ? (
                  <MetaItem
                    label="Designation"
                    value={user.designation ? designationLabel(user.designation) : 'Not set'}
                  />
                ) : (
                  <MetaItem label="Branch" value={user.branch?.name ?? 'None'} />
                )}
                <MetaItem
                  label="Date of birth"
                  value={user.dateOfBirth ? formatDateOnly(user.dateOfBirth) : 'Not set'}
                />
                <MetaItem label="Gender" value={user.gender ? genderLabel(user.gender) : 'Not set'} />
                <MetaItem
                  label="Graduation"
                  value={user.graduationYear ? String(user.graduationYear) : 'Not set'}
                />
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

              <View style={[styles.statusPill, verified ? styles.statusOk : styles.statusPending]}>
                {!verified && <ShieldAlert size={13} color={COLORS.grantText} />}
                <Text style={[styles.statusText, verified && styles.statusTextOk]}>
                  {verificationLabel(user.verificationStatus)}
                </Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>Your posts</Text>
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <LoadingState label="Loading your posts..." />
          ) : isError ? (
            <ErrorState error={error} onRetry={() => void refetch()} />
          ) : (
            <EmptyState
              title="You have not posted yet"
              subtitle={
                verified
                  ? 'Anything you post shows up here.'
                  : 'Posting unlocks once your university email is verified.'
              }
            />
          )
        }
        ListFooterComponent={
          isFetchingNextPage ? (
            <ActivityIndicator style={{ marginVertical: 18 }} color={COLORS.accentOrange} />
          ) : null
        }
      />
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF7F2' },
  listContent: { padding: 16, paddingBottom: 110 },
  profileCard: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 18,
    marginBottom: 20,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  profileActions: { alignItems: 'flex-end', gap: 8 },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    backgroundColor: COLORS.lightBeige,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
  },
  editText: {
    fontSize: 12,
    color: COLORS.primaryBrown,
    fontWeight: FONTS.bold as any,
    marginLeft: 5,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E8C9C9',
    backgroundColor: '#FDF4F4',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
  },
  signOutText: {
    fontSize: 12,
    color: '#B23A3A',
    fontWeight: FONTS.bold as any,
    marginLeft: 5,
  },
  nameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: 12, rowGap: 4 },
  name: {
    fontSize: 19,
    fontWeight: FONTS.bold as any,
    color: COLORS.darkText,
    marginRight: 6,
  },
  emailRow: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  email: { fontSize: 12.5, color: COLORS.mutedText, marginLeft: 5 },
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
  metaValue: {
    fontSize: 13,
    color: COLORS.darkText,
    fontWeight: FONTS.semibold as any,
    marginTop: 2,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
  },
  statusOk: { backgroundColor: '#F0F7F0', borderColor: '#CCE3CC' },
  statusPending: { backgroundColor: COLORS.subCardBackground, borderColor: '#F5DCA8' },
  statusText: {
    fontSize: 11.5,
    fontWeight: FONTS.bold as any,
    color: COLORS.grantText,
    marginLeft: 5,
  },
  statusTextOk: { color: '#2E6B3A', marginLeft: 0 },
  sectionTitle: {
    fontSize: 15,
    fontWeight: FONTS.bold as any,
    color: COLORS.darkText,
    marginBottom: 12,
  },
});
