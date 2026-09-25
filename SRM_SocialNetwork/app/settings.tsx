import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronRight,
  GraduationCap,
  Lock,
  LogOut,
  Moon,
  Shield,
  User,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar } from '../components/Avatar';
import { FacultyBadge } from '../components/FacultyBadge';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { COLORS, FONTS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { verificationLabel } from '../lib/format';

export default function SettingsScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [pushEnabled, setPushEnabled] = useState(true);
  const [emailDigest, setEmailDigest] = useState(false);

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out of UniConnect?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => signOut(),
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingWrapper>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backBtn}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ArrowLeft size={20} color={COLORS.primaryDark} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Settings</Text>
          <View style={{ width: 36 }} />
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* Account Profile Card */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>ACADEMIC IDENTITY</Text>
          </View>
          <View style={styles.card}>
            <View style={styles.profileRow}>
              <Avatar name={user?.fullName ?? ''} uri={user?.avatarUrl} size={48} role={user?.role} />
              <View style={styles.profileDetails}>
                <View style={styles.userNameRow}>
                  <Text style={styles.userName}>{user?.fullName}</Text>
                  <FacultyBadge role={user?.role} />
                </View>
                <Text style={styles.userEmail}>{user?.email}</Text>
                <View style={styles.verifiedPill}>
                  <GraduationCap size={12} color={COLORS.accentOrange} />
                  <Text style={styles.verifiedText}>
                    {user?.university.shortName ?? 'University'} •{' '}
                    {user ? verificationLabel(user.verificationStatus) : ''}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Preferences Section */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>NOTIFICATIONS</Text>
          </View>
          <View style={styles.card}>
            <View style={styles.settingRow}>
              <View style={styles.settingLeft}>
                <View style={styles.iconBadge}>
                  <Bell size={16} color={COLORS.primaryDark} />
                </View>
                <View>
                  <Text style={styles.settingLabel}>Discussion Alerts</Text>
                  <Text style={styles.settingDesc}>Replies on your posts & mentions</Text>
                </View>
              </View>
              <Switch
                value={pushEnabled}
                onValueChange={setPushEnabled}
                trackColor={{ false: COLORS.borderBeige, true: COLORS.accentOrange }}
                thumbColor={COLORS.whiteText}
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.settingRow}>
              <View style={styles.settingLeft}>
                <View style={styles.iconBadge}>
                  <Shield size={16} color={COLORS.primaryDark} />
                </View>
                <View>
                  <Text style={styles.settingLabel}>Campus Weekly Digest</Text>
                  <Text style={styles.settingDesc}>Top trending research & announcements</Text>
                </View>
              </View>
              <Switch
                value={emailDigest}
                onValueChange={setEmailDigest}
                trackColor={{ false: COLORS.borderBeige, true: COLORS.accentOrange }}
                thumbColor={COLORS.whiteText}
              />
            </View>
          </View>

          {/* Privacy & Security */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>PRIVACY & SECURITY</Text>
          </View>
          <View style={styles.card}>
            <TouchableOpacity style={styles.linkRow} activeOpacity={0.7}>
              <View style={styles.settingLeft}>
                <View style={styles.iconBadge}>
                  <Lock size={16} color={COLORS.primaryDark} />
                </View>
                <Text style={styles.settingLabel}>Campus Domain Verification</Text>
              </View>
              <ChevronRight size={18} color={COLORS.mutedText} />
            </TouchableOpacity>
          </View>

          {/* Danger Zone / Sign Out */}
          <View style={[styles.sectionHeader, { marginTop: 24 }]}>
            <Text style={styles.sectionTitle}>SESSION</Text>
          </View>
          <TouchableOpacity
            style={styles.signOutCard}
            onPress={handleSignOut}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Sign out of UniConnect"
          >
            <LogOut size={18} color="#DC2626" />
            <Text style={styles.signOutLabel}>Sign Out of UniConnect</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF7F2',
  },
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
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: FONTS.bold as any,
    color: COLORS.primaryDark,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  sectionHeader: {
    marginTop: 18,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: FONTS.bold as any,
    color: COLORS.mutedText,
    letterSpacing: 0.8,
  },
  card: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 14,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  profileDetails: {
    flex: 1,
  },
  userNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userName: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: FONTS.bold as any,
    color: COLORS.darkText,
  },
  userEmail: {
    fontSize: 12,
    color: COLORS.mutedText,
    marginTop: 2,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  verifiedText: {
    fontSize: 11,
    fontWeight: FONTS.semibold as any,
    color: COLORS.accentOrange,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: COLORS.lightBeige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingLabel: {
    fontSize: 13.5,
    fontWeight: FONTS.medium as any,
    color: COLORS.primaryDark,
  },
  settingDesc: {
    fontSize: 11,
    color: COLORS.mutedText,
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderBeige,
    marginVertical: 10,
  },
  signOutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 4,
  },
  signOutLabel: {
    fontSize: 13.5,
    fontWeight: FONTS.bold as any,
    color: '#DC2626',
  },
});
