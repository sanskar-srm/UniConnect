import { useRouter } from 'expo-router';
import { Check, Clock, Inbox, X } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { Avatar } from '../components/Avatar';
import { FacultyBadge } from '../components/FacultyBadge';
import { RequestCardsSkeleton } from '../components/ListSkeletons';
import { EmptyState, ErrorState } from '../components/StateViews';
import { ScreenHeader } from '../components/ScreenHeader';
import { useAcceptMessageRequest, useMessageRequests, useRejectMessageRequest } from '../hooks/useChat';
import { useManualRefresh } from '../hooks/useManualRefresh';
import { ApiError } from '../lib/api';
import { roleLabel, timeAgo } from '../lib/format';
import type { MessageRequest } from '../types';
import { useTheme } from '../theme';

/**
 * People who want to start a conversation. The only actions are Accept and Reject - by
 * product decision there is deliberately no Report option on requests.
 */
export default function MessageRequestsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const incoming = useMessageRequests('incoming');
  const outgoing = useMessageRequests('outgoing');
  const pullToRefresh = useManualRefresh(() => Promise.all([incoming.refetch(), outgoing.refetch()]));
  const accept = useAcceptMessageRequest();
  const reject = useRejectMessageRequest();
  const [errors, setErrors] = useState<Record<string, string>>({});

  const busyId = (accept.isPending && accept.variables) || (reject.isPending && reject.variables) || null;

  const failWith = (requestId: string) => (error: Error) =>
    setErrors((previous) => ({
      ...previous,
      [requestId]: error instanceof ApiError ? error.message : 'Something went wrong. Try again.',
    }));

  const clearError = (requestId: string) =>
    setErrors((previous) => {
      const { [requestId]: _removed, ...rest } = previous;
      return rest;
    });

  const handleAccept = (request: MessageRequest) => {
    clearError(request.id);
    accept.mutate(request.id, {
      onSuccess: ({ conversationId }) => router.push({ pathname: '/chat/[id]', params: { id: conversationId } }),
      onError: failWith(request.id),
    });
  };

  const handleReject = (request: MessageRequest) => {
    clearError(request.id);
    reject.mutate(request.id, { onError: failWith(request.id) });
  };

  const renderIncoming = (request: MessageRequest) => {
    const busy = busyId === request.id;
    return (
      <Card key={request.id} className="mb-3 gap-0 rounded-2xl p-3.5">
        <Pressable
          className="flex-row items-center active:opacity-85"
          onPress={() => router.push({ pathname: '/user/[id]', params: { id: request.sender.id } })}
        >
          <Avatar
            name={request.sender.fullName}
            uri={request.sender.avatarUrl}
            preset={request.sender.avatarPreset}
            size={44}
            role={request.sender.role}
          />
          <View className="ml-3 flex-1">
            <View className="flex-row items-center">
              <Text className="shrink text-sm font-bold" numberOfLines={1}>
                {request.sender.fullName}
              </Text>
              <FacultyBadge role={request.sender.role} />
            </View>
            <Text className="text-muted-foreground mt-0.5 text-[11.5px]">
              {roleLabel(request.sender.role)} • {timeAgo(request.createdAt)}
            </Text>
          </View>
        </Pressable>

        <Text className="mt-3 text-sm leading-5">{request.initialMessage}</Text>

        {errors[request.id] && <Text className="text-destructive mt-2 text-xs">{errors[request.id]}</Text>}

        <View className="mt-3.5 flex-row justify-end gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            className="border-border min-w-[92px] border"
            disabled={busy}
            loading={busy && reject.isPending}
            onPress={() => handleReject(request)}
            accessibilityLabel={`Reject request from ${request.sender.fullName}`}
          >
            <X size={15} color={colors.subtleForeground} />
            <Text className="text-[12.5px] font-bold text-subtle">Reject</Text>
          </Button>
          <Button
            size="sm"
            className="min-w-[92px]"
            disabled={busy}
            loading={busy && accept.isPending}
            onPress={() => handleAccept(request)}
            accessibilityLabel={`Accept request from ${request.sender.fullName}`}
          >
            <Check size={15} color={colors.primaryForeground} />
            <Text className="text-[12.5px] font-bold">Accept</Text>
          </Button>
        </View>
      </Card>
    );
  };

  const renderOutgoing = (request: MessageRequest) => (
    <Pressable
      key={request.id}
      className="bg-card border-border active:bg-secondary/60 mb-2 flex-row items-center rounded-2xl border p-3"
      onPress={() => router.push({ pathname: '/user/[id]', params: { id: request.receiver.id } })}
    >
      <Avatar
        name={request.receiver.fullName}
        uri={request.receiver.avatarUrl}
        preset={request.receiver.avatarPreset}
        size={36}
        role={request.receiver.role}
      />
      <View className="ml-3 flex-1">
        <View className="flex-row items-center">
          <Text className="shrink text-sm font-bold" numberOfLines={1}>
            {request.receiver.fullName}
          </Text>
          <FacultyBadge role={request.receiver.role} />
        </View>
        <Text className="text-muted-foreground mt-0.5 text-[11.5px]" numberOfLines={1}>
          {request.initialMessage}
        </Text>
      </View>
      <Badge className="ml-2 gap-1 border-notice-border bg-notice px-2 py-0.5">
        <Clock size={11} color={colors.noticeForeground} />
        <Text className="text-[10.5px] font-bold text-notice-foreground">Pending</Text>
      </Badge>
    </Pressable>
  );

  const incomingList = incoming.data ?? [];
  const outgoingList = outgoing.data ?? [];

  return (
    <SafeAreaView className="bg-background flex-1">
      <ScreenHeader title="Message requests" onBack={() => router.back()} />

      <ScrollView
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
      >
        <Text className="mb-3 text-[15px] font-bold">Received</Text>
        {incoming.isLoading ? (
          <RequestCardsSkeleton />
        ) : incoming.isError ? (
          <ErrorState error={incoming.error} onRetry={() => void incoming.refetch()} />
        ) : incomingList.length === 0 ? (
          <EmptyState
            icon={<Inbox size={28} color={colors.mutedForeground} />}
            title="No message requests"
            subtitle="No pending requests."
          />
        ) : (
          incomingList.map(renderIncoming)
        )}

        {(outgoing.isError || outgoingList.length > 0) && (
          <>
            <Text className="mb-3 mt-4 text-[15px] font-bold">Sent</Text>
            {outgoing.isError ? (
              <ErrorState error={outgoing.error} onRetry={() => void outgoing.refetch()} />
            ) : (
              outgoingList.map(renderOutgoing)
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
