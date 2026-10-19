import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronRight, Crown, LogOut, UserPlus, Users } from 'lucide-react-native';
import React from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Avatar } from '../../components/Avatar';
import { FacultyBadge } from '../../components/FacultyBadge';
import { GroupInfoSkeleton } from '../../components/ListSkeletons';
import { ErrorState } from '../../components/StateViews';
import { ScreenHeader } from '../../components/ScreenHeader';
import { useAuth } from '../../context/AuthContext';
import { useConversation, useLeaveGroup } from '../../hooks/useChat';
import { ApiError } from '../../lib/api';
import { toast } from '../../lib/toast';
import { roleLabel } from '../../lib/format';
import type { ConversationMemberInfo } from '../../types';
import { useTheme } from '../../theme';

export default function GroupInfoScreen() {
  const { colors } = useTheme();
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
                toast.error('Could not leave', error instanceof ApiError ? error.message : 'Try again.'),
            }),
        },
      ],
    );
  };

  const renderMember = ({ item }: { item: ConversationMemberInfo }) => {
    const isMe = item.user.id === user?.id;
    return (
      <Pressable
        className="bg-card border-border active:bg-secondary/60 mb-2 flex-row items-center rounded-2xl border p-3 shadow-sm shadow-black/5"
        disabled={isMe}
        onPress={() => router.push({ pathname: '/user/[id]', params: { id: item.user.id } })}
      >
        <Avatar
          name={item.user.fullName}
          uri={item.user.avatarUrl}
          preset={item.user.avatarPreset}
          size={40}
          role={item.user.role}
        />
        <View className="ml-3 flex-1">
          <View className="flex-row items-center">
            <Text className="shrink text-sm font-bold" numberOfLines={1}>
              {item.user.fullName}
              {isMe ? ' (You)' : ''}
            </Text>
            <FacultyBadge role={item.user.role} />
          </View>
          <Text className="text-muted-foreground mt-0.5 text-[11.5px]">{roleLabel(item.user.role)}</Text>
        </View>
        {item.role === 'OWNER' && (
          <Badge className="mr-1.5 gap-1 border-notice-border bg-notice px-2 py-0.5">
            <Crown size={11} color={colors.noticeForeground} />
            <Text className="text-[10.5px] font-bold text-notice-foreground">Owner</Text>
          </Badge>
        )}
        {!isMe && <ChevronRight size={18} color={colors.mutedForeground} />}
      </Pressable>
    );
  };

  return (
    <SafeAreaView className="bg-background flex-1">
      <ScreenHeader title="Group info" onBack={() => router.back()} />

      {conversationQuery.isLoading ? (
        <GroupInfoSkeleton />
      ) : conversationQuery.isError || !group ? (
        <ErrorState error={conversationQuery.error} onRetry={() => void conversationQuery.refetch()} />
      ) : (
        <FlatList
          data={group.members}
          keyExtractor={(member) => member.user.id}
          renderItem={renderMember}
          contentContainerClassName="p-4 pb-10"
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View>
              <Card className="mb-3 items-center gap-0 rounded-3xl p-[18px]">
                <View className="border-border h-16 w-16 items-center justify-center rounded-full border bg-secondary">
                  <Users size={26} color={colors.secondaryForeground} />
                </View>
                <Text className="mt-2.5 text-center text-lg font-bold">{group.name}</Text>
                <Text className="text-muted-foreground mt-1 text-xs">
                  {group.memberCount} members • created{' '}
                  {new Date(group.createdAt).toLocaleDateString(undefined, {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </Text>
              </Card>

              {isOwner && (
                <Pressable
                  className="bg-card border-border active:bg-secondary/60 mb-3 flex-row items-center gap-2.5 rounded-2xl border p-3.5"
                  onPress={() => router.push({ pathname: '/create-group', params: { conversationId: group.id } })}
                >
                  <UserPlus size={18} color={colors.primary} />
                  <Text className="text-secondary-foreground flex-1 text-sm font-semibold">Add people</Text>
                  <ChevronRight size={18} color={colors.mutedForeground} />
                </Pressable>
              )}

              <Text className="mb-2.5 mt-2 text-[15px] font-bold">Members</Text>
            </View>
          }
          ListFooterComponent={
            <Button
              variant="destructive-outline"
              size="lg"
              className="mt-4 h-12 rounded-2xl border-destructive/30 bg-destructive-soft"
              loading={leave.isPending}
              onPress={confirmLeave}
            >
              <LogOut size={17} color={colors.destructive} />
              <Text className="text-[13.5px] font-bold">Leave group</Text>
            </Button>
          }
        />
      )}
    </SafeAreaView>
  );
}
