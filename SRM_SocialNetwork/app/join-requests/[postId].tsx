import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Check, Inbox, X } from 'lucide-react-native';
import React from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '../../components/Avatar';
import { FacultyBadge } from '../../components/FacultyBadge';
import { useOpenProfile } from '../../components/PostCard';
import { CommentsSkeleton } from '../../components/PostSkeletons';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { COLORS, FONTS } from '../../constants/theme';
import { usePost } from '../../hooks/useComments';
import { useAnswerJoinRequest, useJoinRequests } from '../../hooks/useFeed';
import { ApiError } from '../../lib/api';
import { displayName, timeAgo } from '../../lib/format';
import type { JoinRequest } from '../../types';

/**
 * The author's requests for one teammate call / hackathon team: pending first. Accepting adds
 * the person to the team (the post closes itself when it is full); declining just answers.
 */
export default function JoinRequestsScreen() {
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
    <View style={styles.card}>
      <TouchableOpacity
        style={styles.who}
        onPress={() => openProfile(item.applicant.id)}
        accessibilityRole="button"
        accessibilityLabel={`Open ${displayName(item.applicant)}'s profile`}
      >
        <Avatar name={item.applicant.fullName} uri={item.applicant.avatarUrl} size={40} role={item.applicant.role} />
        <View style={styles.whoText}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {displayName(item.applicant)}
            </Text>
            <FacultyBadge role={item.applicant.role} />
          </View>
          <Text style={styles.meta}>
            {item.applicant.department?.shortName ?? 'No department'} • {timeAgo(item.createdAt)}
          </Text>
        </View>
      </TouchableOpacity>

      <Text style={styles.message}>{item.message}</Text>
      {item.skills.length > 0 ? (
        <View style={styles.skills}>
          {item.skills.map((skill) => (
            <View key={skill} style={styles.skill}>
              <Text style={styles.skillText}>{skill}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {item.status === 'PENDING' ? (
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.decline, answering === item.id && styles.busy]}
            onPress={() => answer.mutate({ requestId: item.id, accept: false })}
            disabled={answer.isPending}
            accessibilityRole="button"
            accessibilityLabel={`Decline ${item.applicant.fullName}`}
          >
            <X size={15} color={COLORS.secondaryText} />
            <Text style={styles.declineText}>Decline</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.accept, (closed || answering === item.id) && styles.busy]}
            onPress={() => answer.mutate({ requestId: item.id, accept: true })}
            disabled={answer.isPending || closed}
            accessibilityRole="button"
            accessibilityLabel={`Accept ${item.applicant.fullName}`}
          >
            <Check size={15} color={COLORS.whiteText} />
            <Text style={styles.acceptText}>Accept</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <Text style={[styles.answered, item.status === 'ACCEPTED' && { color: COLORS.successGreen }]}>
          {item.status === 'ACCEPTED' ? 'On the team' : 'Declined'}
        </Text>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={leave} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Go back">
          <ArrowLeft size={20} color={COLORS.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          Requests
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <FlatList
        data={requestsQuery.data ?? []}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          post ? (
            <View style={styles.summary}>
              <Text style={styles.summaryTitle}>{post.title}</Text>
              <Text style={styles.meta}>
                {post.participation?.count ?? 0} of {post.participation?.spotsTotal ?? '?'} places filled
                {closed ? ' • Closed' : ''}
              </Text>
            </View>
          ) : null
        }
        ListEmptyComponent={
          requestsQuery.isLoading ? (
            <CommentsSkeleton count={2} />
          ) : requestsQuery.isError ? (
            <ErrorState error={requestsQuery.error} onRetry={() => void requestsQuery.refetch()} />
          ) : (
            <EmptyState
              icon={<Inbox size={28} color={COLORS.mutedText} />}
              title="No requests yet"
              subtitle="When someone asks to join, they show up here."
            />
          )
        }
        ListFooterComponent={
          answer.error ? (
            <Text style={styles.error}>
              {answer.error instanceof ApiError ? answer.error.message : 'Could not answer the request.'}
            </Text>
          ) : null
        }
      />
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
  list: { padding: 16, paddingBottom: 40 },
  summary: { marginBottom: 14 },
  summaryTitle: { fontSize: 16, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  card: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 14,
    marginBottom: 12,
  },
  who: { flexDirection: 'row', alignItems: 'center' },
  whoText: { flex: 1, marginLeft: 10 },
  nameRow: { flexDirection: 'row', alignItems: 'center' },
  name: { fontSize: 14, fontWeight: FONTS.bold as any, color: COLORS.darkText, flexShrink: 1 },
  meta: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 2 },
  message: { fontSize: 13.5, color: COLORS.secondaryText, lineHeight: 19, marginTop: 10 },
  skills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  skill: { backgroundColor: COLORS.unilearnSoft, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 3 },
  skillText: { fontSize: 11.5, fontWeight: FONTS.semibold as any, color: COLORS.unilearn },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  decline: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
  },
  declineText: { fontSize: 13, fontWeight: FONTS.bold as any, color: COLORS.secondaryText },
  accept: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: 40,
    borderRadius: 12,
    backgroundColor: COLORS.unilearn,
  },
  acceptText: { fontSize: 13, fontWeight: FONTS.bold as any, color: COLORS.whiteText },
  busy: { opacity: 0.5 },
  answered: { fontSize: 12.5, fontWeight: FONTS.bold as any, color: COLORS.mutedText, marginTop: 12 },
  error: { fontSize: 12, color: COLORS.errorRed, marginTop: 8, textAlign: 'center' },
});
