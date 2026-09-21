import { useRouter } from 'expo-router';
import { BellOff, MessageSquare } from 'lucide-react-native';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { COLORS, FONTS } from '../../constants/theme';
import { useNavbarScroll } from '../../context/ScrollContext';
import { useFeed } from '../../hooks/useFeed';
import { useAuth } from '../../context/AuthContext';
import { timeAgo } from '../../lib/format';

/**
 * There is no notifications endpoint yet, so this screen shows nothing invented. What it
 * can show honestly is real activity on the current user's own posts, read from the feed API.
 */
export default function ActivityScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { onScrollHandler } = useNavbarScroll();

  const { posts, isLoading } = useFeed({ authorId: user?.id ?? null, live: false });
  const discussed = posts.filter((post) => post.commentCount > 0);

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingWrapper>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Activity</Text>
          <Text style={styles.headerSubtitle}>Discussion on the posts you wrote</Text>
        </View>

        <ScrollView
          onScroll={onScrollHandler}
          scrollEventThrottle={16}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {discussed.length > 0 ? (
            discussed.map((post) => (
              <TouchableOpacity
                key={post.id}
                style={styles.row}
                activeOpacity={0.85}
                onPress={() => router.push({ pathname: '/comments', params: { postId: post.id } })}
              >
                <View style={styles.rowIcon}>
                  <MessageSquare size={16} color={COLORS.primaryBrown} />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>
                    {post.commentCount} {post.commentCount === 1 ? 'reply' : 'replies'} on your post
                  </Text>
                  <Text style={styles.rowBody} numberOfLines={2}>
                    {post.title ?? post.content}
                  </Text>
                  <Text style={styles.rowTime}>{timeAgo(post.updatedAt)}</Text>
                </View>
              </TouchableOpacity>
            ))
          ) : (
            <View style={styles.empty}>
              <BellOff size={30} color={COLORS.mutedText} />
              <Text style={styles.emptyTitle}>
                {isLoading ? 'Loading activity...' : 'Nothing here yet'}
              </Text>
              <Text style={styles.emptyText}>
                When someone comments on your posts, it shows up here.
              </Text>
            </View>
          )}

          <View style={styles.noticeCard}>
            <Text style={styles.noticeTitle}>Not built yet</Text>
            <Text style={styles.noticeBody}>
              Push notifications, mentions, direct messages and follow requests need API
              endpoints that do not exist in this build. Nothing on this screen is mocked.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF7F2' },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.lightBeige,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderBeige,
  },
  headerTitle: { fontSize: 18, fontWeight: FONTS.bold as any, color: COLORS.primaryDark },
  headerSubtitle: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 2 },
  content: { padding: 16, paddingBottom: 110 },
  row: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 14,
    marginBottom: 10,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.lightBeige,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rowTitle: { fontSize: 13.5, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  rowBody: { fontSize: 12.5, color: COLORS.secondaryText, marginTop: 3, lineHeight: 18 },
  rowTime: { fontSize: 11, color: COLORS.mutedText, marginTop: 5 },
  empty: { alignItems: 'center', paddingVertical: 40 },
  emptyTitle: {
    fontSize: 15,
    fontWeight: FONTS.bold as any,
    color: COLORS.darkText,
    marginTop: 12,
  },
  emptyText: {
    fontSize: 12.5,
    color: COLORS.mutedText,
    marginTop: 4,
    textAlign: 'center',
    paddingHorizontal: 30,
    lineHeight: 18,
  },
  noticeCard: {
    marginTop: 18,
    backgroundColor: COLORS.subCardBackground,
    borderWidth: 1,
    borderColor: '#F5DCA8',
    borderRadius: 14,
    padding: 14,
  },
  noticeTitle: {
    fontSize: 11,
    fontWeight: FONTS.bold as any,
    color: COLORS.grantText,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  noticeBody: { fontSize: 12, color: COLORS.grantText, marginTop: 6, lineHeight: 17 },
});
