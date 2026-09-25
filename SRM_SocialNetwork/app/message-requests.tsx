import { useRouter } from 'expo-router';
import { ArrowLeft, Check, Clock, Inbox, X } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '../components/Avatar';
import { FacultyBadge } from '../components/FacultyBadge';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { COLORS, FONTS } from '../constants/theme';
import {
  useAcceptMessageRequest,
  useMessageRequests,
  useRejectMessageRequest,
} from '../hooks/useChat';
import { ApiError } from '../lib/api';
import { roleLabel, timeAgo } from '../lib/format';
import type { MessageRequest } from '../types';

/**
 * People who want to start a conversation. The only actions are Accept and Reject - by
 * product decision there is deliberately no Report option on requests.
 */
export default function MessageRequestsScreen() {
  const router = useRouter();
  const incoming = useMessageRequests('incoming');
  const outgoing = useMessageRequests('outgoing');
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
      onSuccess: ({ conversationId }) =>
        router.push({ pathname: '/chat/[id]', params: { id: conversationId } }),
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
      <View key={request.id} style={styles.card}>
        <TouchableOpacity
          style={styles.cardHeader}
          activeOpacity={0.85}
          onPress={() => router.push({ pathname: '/user/[id]', params: { id: request.sender.id } })}
        >
          <Avatar name={request.sender.fullName} uri={request.sender.avatarUrl} size={44} role={request.sender.role} />
          <View style={styles.cardIdentity}>
            <View style={styles.nameRow}>
              <Text style={styles.cardName} numberOfLines={1}>
                {request.sender.fullName}
              </Text>
              <FacultyBadge role={request.sender.role} />
            </View>
            <Text style={styles.cardMeta}>
              {roleLabel(request.sender.role)} • {timeAgo(request.createdAt)}
            </Text>
          </View>
        </TouchableOpacity>

        <Text style={styles.message}>{request.initialMessage}</Text>

        {errors[request.id] && <Text style={styles.errorText}>{errors[request.id]}</Text>}

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.rejectBtn, busy && styles.disabled]}
            disabled={busy}
            onPress={() => handleReject(request)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`Reject request from ${request.sender.fullName}`}
          >
            {busy && reject.isPending ? (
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
            onPress={() => handleAccept(request)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`Accept request from ${request.sender.fullName}`}
          >
            {busy && accept.isPending ? (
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
  };

  const renderOutgoing = (request: MessageRequest) => (
    <TouchableOpacity
      key={request.id}
      style={styles.sentRow}
      activeOpacity={0.85}
      onPress={() => router.push({ pathname: '/user/[id]', params: { id: request.receiver.id } })}
    >
      <Avatar name={request.receiver.fullName} uri={request.receiver.avatarUrl} size={36} role={request.receiver.role} />
      <View style={styles.cardIdentity}>
        <View style={styles.nameRow}>
          <Text style={styles.cardName} numberOfLines={1}>
            {request.receiver.fullName}
          </Text>
          <FacultyBadge role={request.receiver.role} />
        </View>
        <Text style={styles.cardMeta} numberOfLines={1}>
          {request.initialMessage}
        </Text>
      </View>
      <View style={styles.pendingPill}>
        <Clock size={11} color={COLORS.grantText} />
        <Text style={styles.pendingText}>Pending</Text>
      </View>
    </TouchableOpacity>
  );

  const incomingList = incoming.data ?? [];
  const outgoingList = outgoing.data ?? [];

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
        <Text style={styles.headerTitle}>Message requests</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={incoming.isRefetching || outgoing.isRefetching}
            onRefresh={() => {
              void incoming.refetch();
              void outgoing.refetch();
            }}
            tintColor={COLORS.accentOrange}
            colors={[COLORS.accentOrange]}
          />
        }
      >
        <Text style={styles.sectionTitle}>Received</Text>
        {incoming.isLoading ? (
          <LoadingState label="Loading requests..." />
        ) : incoming.isError ? (
          <ErrorState error={incoming.error} onRetry={() => void incoming.refetch()} />
        ) : incomingList.length === 0 ? (
          <EmptyState
            icon={<Inbox size={30} color={COLORS.mutedText} />}
            title="No message requests"
            subtitle="When someone you have not chatted with messages you, it shows up here first."
          />
        ) : (
          incomingList.map(renderIncoming)
        )}

        {(outgoing.isError || outgoingList.length > 0) && (
          <>
            <Text style={[styles.sectionTitle, styles.sentTitle]}>Sent</Text>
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
  content: { padding: 16, paddingBottom: 40 },
  sectionTitle: { fontSize: 15, fontWeight: FONTS.bold as any, color: COLORS.darkText, marginBottom: 12 },
  sentTitle: { marginTop: 18 },
  card: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 14,
    marginBottom: 12,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  cardIdentity: { flex: 1, marginLeft: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'center' },
  cardName: { fontSize: 14, fontWeight: FONTS.bold as any, color: COLORS.darkText, flexShrink: 1 },
  cardMeta: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 2 },
  message: { fontSize: 14, color: COLORS.darkText, marginTop: 12, lineHeight: 20 },
  errorText: { fontSize: 12, color: '#B23A3A', marginTop: 8 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 14 },
  rejectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minWidth: 92,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    backgroundColor: COLORS.lightBeige,
  },
  rejectText: { fontSize: 12.5, fontWeight: FONTS.bold as any, color: COLORS.secondaryText },
  acceptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minWidth: 92,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.primaryBrown,
  },
  acceptText: { fontSize: 12.5, fontWeight: FONTS.bold as any, color: COLORS.whiteText },
  disabled: { opacity: 0.45 },
  sentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 12,
    marginBottom: 8,
  },
  pendingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.subCardBackground,
    borderWidth: 1,
    borderColor: '#F5DCA8',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginLeft: 8,
  },
  pendingText: { fontSize: 10.5, fontWeight: FONTS.bold as any, color: COLORS.grantText },
});
