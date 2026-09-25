import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, ChevronRight, Crown, LogOut, UserPlus, Users } from 'lucide-react-native';
import React from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '../../components/Avatar';
import { FacultyBadge } from '../../components/FacultyBadge';
import { ErrorState, LoadingState } from '../../components/StateViews';
import { COLORS, FONTS } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { useConversation, useLeaveGroup } from '../../hooks/useChat';
import { ApiError } from '../../lib/api';
import { roleLabel } from '../../lib/format';
import type { ConversationMemberInfo } from '../../types';

export default function GroupInfoScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const conversationId = id ?? '';
  const { user } = useAuth();

  const conversationQuery = useConversation(conversationId);
  const leave = useLeaveGroup(conversationId);
  const group = conversationQuery.data;
  const isOwner = group?.myRole === 'OWNER';

  const confirmLeave = () => {
    Alert.alert(
      'Leave group',
      isOwner
        ? 'You own this group. Ownership passes to the longest-standing member when you leave.'
        : 'You will stop receiving messages from this group.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Leave',
          style: 'destructive',
          onPress: () =>
            leave.mutate(undefined, {
              // The chat screen underneath is for a group we are no longer in.
              onSuccess: () => router.dismissTo('/(tabs)/chats'),
              onError: (error) =>
                Alert.alert('Could not leave', error instanceof ApiError ? error.message : 'Try again.'),
            }),
        },
      ],
    );
  };

  const renderMember = ({ item }: { item: ConversationMemberInfo }) => {
    const isMe = item.user.id === user?.id;
    return (
      <TouchableOpacity
        style={styles.memberRow}
        activeOpacity={0.85}
        disabled={isMe}
        onPress={() => router.push({ pathname: '/user/[id]', params: { id: item.user.id } })}
      >
        <Avatar name={item.user.fullName} uri={item.user.avatarUrl} size={40} role={item.user.role} />
        <View style={styles.memberDetails}>
          <View style={styles.memberNameRow}>
            <Text style={styles.memberName} numberOfLines={1}>
              {item.user.fullName}
              {isMe ? ' (You)' : ''}
            </Text>
            <FacultyBadge role={item.user.role} />
          </View>
          <Text style={styles.memberMeta}>{roleLabel(item.user.role)}</Text>
        </View>
        {item.role === 'OWNER' && (
          <View style={styles.ownerPill}>
            <Crown size={11} color={COLORS.grantText} />
            <Text style={styles.ownerText}>Owner</Text>
          </View>
        )}
        {!isMe && <ChevronRight size={18} color={COLORS.mutedText} />}
      </TouchableOpacity>
    );
  };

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
        <Text style={styles.headerTitle}>Group info</Text>
        <View style={{ width: 40 }} />
      </View>

      {conversationQuery.isLoading ? (
        <LoadingState label="Loading group..." />
      ) : conversationQuery.isError || !group ? (
        <ErrorState error={conversationQuery.error} onRetry={() => void conversationQuery.refetch()} />
      ) : (
        <FlatList
          data={group.members}
          keyExtractor={(member) => member.user.id}
          renderItem={renderMember}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View>
              <View style={styles.groupCard}>
                <View style={styles.groupAvatar}>
                  <Users size={26} color={COLORS.primaryDark} />
                </View>
                <Text style={styles.groupName}>{group.name}</Text>
                <Text style={styles.groupMeta}>
                  {group.memberCount} members • created{' '}
                  {new Date(group.createdAt).toLocaleDateString(undefined, {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </Text>
              </View>

              {isOwner && (
                <TouchableOpacity
                  style={styles.actionRow}
                  activeOpacity={0.85}
                  onPress={() =>
                    router.push({ pathname: '/create-group', params: { conversationId: group.id } })
                  }
                >
                  <UserPlus size={18} color={COLORS.primaryBrown} />
                  <Text style={styles.actionText}>Add people</Text>
                  <ChevronRight size={18} color={COLORS.mutedText} />
                </TouchableOpacity>
              )}

              <Text style={styles.sectionTitle}>Members</Text>
            </View>
          }
          ListFooterComponent={
            <TouchableOpacity
              style={[styles.leaveRow, leave.isPending && { opacity: 0.5 }]}
              activeOpacity={0.85}
              disabled={leave.isPending}
              onPress={confirmLeave}
            >
              {leave.isPending ? (
                <ActivityIndicator size="small" color="#B23A3A" />
              ) : (
                <LogOut size={17} color="#B23A3A" />
              )}
              <Text style={styles.leaveText}>Leave group</Text>
            </TouchableOpacity>
          }
        />
      )}
    </SafeAreaView>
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
  headerTitle: { fontSize: 15, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  listContent: { padding: 16, paddingBottom: 40 },
  groupCard: {
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 18,
    marginBottom: 12,
  },
  groupAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#EAE1D7',
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupName: {
    fontSize: 18,
    fontWeight: FONTS.bold as any,
    color: COLORS.darkText,
    marginTop: 10,
    textAlign: 'center',
  },
  groupMeta: { fontSize: 12, color: COLORS.mutedText, marginTop: 4 },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 14,
    marginBottom: 12,
  },
  actionText: { flex: 1, fontSize: 14, fontWeight: FONTS.semibold as any, color: COLORS.primaryDark },
  sectionTitle: {
    fontSize: 15,
    fontWeight: FONTS.bold as any,
    color: COLORS.darkText,
    marginTop: 8,
    marginBottom: 10,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 12,
    marginBottom: 8,
  },
  memberDetails: { flex: 1, marginLeft: 12 },
  memberNameRow: { flexDirection: 'row', alignItems: 'center' },
  memberName: { fontSize: 14, fontWeight: FONTS.bold as any, color: COLORS.darkText, flexShrink: 1 },
  memberMeta: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 2 },
  ownerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.subCardBackground,
    borderWidth: 1,
    borderColor: '#F5DCA8',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginRight: 6,
  },
  ownerText: { fontSize: 10.5, fontWeight: FONTS.bold as any, color: COLORS.grantText },
  leaveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#E8C9C9',
    backgroundColor: '#FDF4F4',
    borderRadius: 14,
    paddingVertical: 13,
    marginTop: 16,
  },
  leaveText: { fontSize: 13.5, fontWeight: FONTS.bold as any, color: '#B23A3A' },
});
