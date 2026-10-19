import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, Inbox, X } from 'lucide-react-native';
import React from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Avatar } from '../../components/Avatar';
import { FacultyBadge } from '../../components/FacultyBadge';
import { RequestCardsSkeleton } from '../../components/ListSkeletons';
import { useOpenProfile } from '../../components/PostCard';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { ScreenHeader } from '../../components/ScreenHeader';
import { usePost } from '../../hooks/useComments';
import { useAnswerJoinRequest, useJoinRequests } from '../../hooks/useFeed';
import { ApiError } from '../../lib/api';
import { displayName, timeAgo } from '../../lib/format';
import type { JoinRequest } from '../../types';
import { useTheme } from '../../theme';

/**
 * The author's requests for one teammate call / hackathon team: pending first. Accepting adds
 * the person to the team (the post closes itself when it is full); declining just answers.
 */
export default function JoinRequestsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const postQuery = usePost(postId);
  const requestsQuery = useJoinRequests(postId);
  const answer = useAnswerJoinRequest(postId ?? '');
  const openProfile = useOpenProfile();
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  const post = postQuery.data;
  const closed = post?.status === 'CLOSED';
  const answering = answer.isPending ? answer.variables?.requestId : null;

  const renderItem = ({ item }: { item: JoinRequest }) => (
    <Card className="mb-3 gap-0 rounded-2xl p-3.5">
      <Pressable
        className="flex-row items-center active:opacity-80"
        onPress={() => openProfile(item.applicant.id)}
        accessibilityRole="button"
        accessibilityLabel={`Open ${displayName(item.applicant)}'s profile`}
      >
        <Avatar
          name={item.applicant.fullName}
          uri={item.applicant.avatarUrl}
          preset={item.applicant.avatarPreset}
          size={40}
          role={item.applicant.role}
        />
        <View className="ml-2.5 flex-1">
          <View className="flex-row items-center">
            <Text className="shrink text-sm font-bold" numberOfLines={1}>
              {displayName(item.applicant)}
            </Text>
            <FacultyBadge role={item.applicant.role} />
          </View>
          <Text className="text-muted-foreground mt-0.5 text-[11.5px]">
            {item.applicant.department?.shortName ?? 'No department'} • {timeAgo(item.createdAt)}
          </Text>
        </View>
      </Pressable>

      <Text className="mt-2.5 text-[13.5px] leading-[19px] text-subtle">{item.message}</Text>
      {item.skills.length > 0 ? (
        <View className="mt-2 flex-row flex-wrap gap-1.5">
          {item.skills.map((skill) => (
            <Badge key={skill} className="bg-unilearn-soft border-transparent px-2.5 py-0.5">
              <Text className="text-unilearn text-[11.5px] font-semibold">{skill}</Text>
            </Badge>
          ))}
        </View>
      ) : null}

      {item.status === 'PENDING' ? (
        <View className="mt-3 flex-row gap-2">
          <Button
            variant="outline"
            className="h-10 flex-1 rounded-xl"
            onPress={() => answer.mutate({ requestId: item.id, accept: false })}
            disabled={answer.isPending && answering !== item.id}
            loading={answering === item.id && answer.variables?.accept === false}
            accessibilityLabel={`Decline ${item.applicant.fullName}`}
          >
            <X size={15} color={colors.subtleForeground} />
            <Text className="text-[13px] font-bold text-subtle">Decline</Text>
          </Button>
          <Button
            variant="unilearn"
            className="h-10 flex-1 rounded-xl"
            onPress={() => answer.mutate({ requestId: item.id, accept: true })}
            disabled={(answer.isPending && answering !== item.id) || closed}
            loading={answering === item.id && answer.variables?.accept === true}
            accessibilityLabel={`Accept ${item.applicant.fullName}`}
          >
            <Check size={15} color={colors.onAccent} />
            <Text className="text-[13px] font-bold">Accept</Text>
          </Button>
        </View>
      ) : (
        <Text
          className={cn(
            'mt-3 text-[12.5px] font-bold',
            item.status === 'ACCEPTED' ? 'text-success' : 'text-muted-foreground',
          )}
        >
          {item.status === 'ACCEPTED' ? 'On the team' : 'Declined'}
        </Text>
      )}
    </Card>
  );

  return (
    <SafeAreaView className="bg-background flex-1">
      <ScreenHeader title="Requests" onBack={leave} />

      <FlatList
        data={requestsQuery.data ?? []}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerClassName="p-4 pb-10"
        ListHeaderComponent={
          post ? (
            <View className="mb-3.5">
              <Text className="text-base font-bold">{post.title}</Text>
              <Text className="text-muted-foreground mt-0.5 text-[11.5px]">
                {post.participation?.count ?? 0} of {post.participation?.spotsTotal ?? '?'} places filled
                {closed ? ' • Closed' : ''}
              </Text>
            </View>
          ) : null
        }
        ListEmptyComponent={
          requestsQuery.isLoading ? (
            <RequestCardsSkeleton label="Loading join requests" />
          ) : requestsQuery.isError ? (
            <ErrorState error={requestsQuery.error} onRetry={() => void requestsQuery.refetch()} />
          ) : (
            <EmptyState
              icon={<Inbox size={28} color={colors.mutedForeground} />}
              title="No requests yet"
              subtitle="No requests yet."
            />
          )
        }
        ListFooterComponent={
          answer.error ? (
            <Text className="text-destructive mt-2 text-center text-xs">
              {answer.error instanceof ApiError ? answer.error.message : 'Could not answer the request.'}
            </Text>
          ) : null
        }
      />
    </SafeAreaView>
  );
}
