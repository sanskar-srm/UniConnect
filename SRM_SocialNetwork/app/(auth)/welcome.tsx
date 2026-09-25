import { useRouter } from 'expo-router';
import { GraduationCap, MessagesSquare, ShieldCheck, Users } from 'lucide-react-native';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, FONTS } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { useUniversities } from '../../hooks/useMeta';

/**
 * First screen for anyone signed out. Everything after it is one path: email -> code ->
 * (new accounts) the Student or Faculty registration form, chosen by the server from the
 * email domain -> the app.
 */
export default function WelcomeScreen() {
  const router = useRouter();
  const { sessionExpired } = useAuth();
  const { data: universities } = useUniversities();
  const universityName = universities?.[0]?.name;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.logoBadge}>
          <GraduationCap size={34} color={COLORS.whiteText} />
        </View>
        <Text style={styles.title}>
          Uni<Text style={styles.titleAccent}>Connect</Text>
        </Text>
        <Text style={styles.subtitle}>VERIFIED ACADEMIC NETWORK</Text>
        {universityName ? <Text style={styles.university}>{universityName}</Text> : null}

        {sessionExpired && (
          <View style={styles.noticeBanner}>
            <Text style={styles.noticeText}>Your session expired. Sign in again to continue.</Text>
          </View>
        )}

        <View style={styles.card}>
          <Point
            icon={<ShieldCheck size={18} color={COLORS.primaryBrown} />}
            title="Verified members only"
            body="Every account is confirmed with a university email address."
          />
          <Point
            icon={<Users size={18} color={COLORS.primaryBrown} />}
            title="Students and faculty"
            body="Your email decides which one you are - faculty carry a blue badge."
          />
          <Point
            icon={<MessagesSquare size={18} color={COLORS.primaryBrown} />}
            title="Your university's feed"
            body="Posts, polls, quizzes, announcements and messages from your campus."
            last
          />
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.primaryBtn}
          activeOpacity={0.85}
          onPress={() => router.push('/(auth)/sign-in')}
          accessibilityRole="button"
          accessibilityLabel="Continue with university email"
        >
          <Text style={styles.primaryBtnText}>Continue with university email</Text>
        </TouchableOpacity>
        <Text style={styles.footerNote}>No passwords. We send a one-time code to your inbox.</Text>
      </View>
    </SafeAreaView>
  );
}

function Point({ icon, title, body, last }: { icon: React.ReactNode; title: string; body: string; last?: boolean }) {
  return (
    <View style={[styles.point, !last && styles.pointDivider]}>
      <View style={styles.pointIcon}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={styles.pointTitle}>{title}</Text>
        <Text style={styles.pointBody}>{body}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF7F2' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  logoBadge: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: COLORS.primaryBrown,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  title: {
    fontSize: 30,
    fontWeight: FONTS.bold as any,
    color: COLORS.primaryDark,
    textAlign: 'center',
    marginTop: 14,
    letterSpacing: -0.5,
  },
  titleAccent: { color: COLORS.accentOrange },
  subtitle: {
    fontSize: 10,
    fontWeight: FONTS.bold as any,
    color: COLORS.mutedText,
    textAlign: 'center',
    letterSpacing: 1.2,
    marginTop: 2,
  },
  university: { fontSize: 12.5, color: COLORS.secondaryText, textAlign: 'center', marginTop: 10 },
  noticeBanner: {
    backgroundColor: COLORS.subCardBackground,
    borderColor: '#F5DCA8',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginTop: 18,
  },
  noticeText: { fontSize: 12, color: COLORS.grantText, fontWeight: FONTS.semibold as any },
  card: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    paddingHorizontal: 18,
    marginTop: 26,
  },
  point: { flexDirection: 'row', paddingVertical: 14 },
  pointDivider: { borderBottomWidth: 1, borderBottomColor: `${COLORS.borderBeige}90` },
  pointIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.lightBeige,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  pointTitle: { fontSize: 13.5, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  pointBody: { fontSize: 12, color: COLORS.mutedText, marginTop: 2, lineHeight: 17 },
  footer: { paddingHorizontal: 24, paddingBottom: 16, paddingTop: 8 },
  primaryBtn: {
    backgroundColor: COLORS.primaryBrown,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: COLORS.whiteText, fontWeight: FONTS.bold as any, fontSize: 14.5 },
  footerNote: { fontSize: 11, color: COLORS.mutedText, textAlign: 'center', marginTop: 10 },
});
