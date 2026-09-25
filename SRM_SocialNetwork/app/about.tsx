import { useRouter } from 'expo-router';
import {
  ArrowLeft,
  BookOpen,
  Code2,
  ExternalLink,
  GraduationCap,
  Heart,
  ShieldCheck,
  Sparkles,
} from 'lucide-react-native';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { COLORS, FONTS } from '../constants/theme';

export default function AboutScreen() {
  const router = useRouter();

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
          <Text style={styles.headerTitle}>About App</Text>
          <View style={{ width: 36 }} />
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* App Branding Badge */}
          <View style={styles.heroCard}>
            <View style={styles.logoBadge}>
              <GraduationCap size={36} color={COLORS.whiteText} />
            </View>
            <Text style={styles.heroTitle}>
              Uni<Text style={styles.heroAccent}>Connect</Text>
            </Text>
            <Text style={styles.heroSubtitle}>Verified Academic Network</Text>
            <View style={styles.versionChip}>
              <Text style={styles.versionText}>Version 1.0.0 (Build 2026.09)</Text>
            </View>
          </View>

          {/* Mission Section */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Sparkles size={18} color={COLORS.accentOrange} />
              <Text style={styles.cardTitle}>OUR MISSION</Text>
            </View>
            <Text style={styles.cardBody}>
              UniConnect connects verified university students, faculty, and campus researchers in
              a focused academic environment. Foster campus collaboration, academic paper
              discussions, project peer reviews, and verified university announcements without social
              media noise.
            </Text>
          </View>

          {/* Highlights */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <ShieldCheck size={18} color={COLORS.accentOrange} />
              <Text style={styles.cardTitle}>SECURITY & TRUST</Text>
            </View>
            <View style={styles.featureItem}>
              <View style={styles.bullet} />
              <Text style={styles.featureText}>
                <Text style={styles.featureBold}>Domain Gated: </Text>
                Only authenticated university email domains (.edu, .ac.in, srmist.edu.in) can publish.
              </Text>
            </View>
            <View style={styles.featureItem}>
              <View style={styles.bullet} />
              <Text style={styles.featureText}>
                <Text style={styles.featureBold}>Zero Spam Policy: </Text>
                Strict academic categorization and campus-wide peer moderation.
              </Text>
            </View>
            <View style={styles.featureItem}>
              <View style={styles.bullet} />
              <Text style={styles.featureText}>
                <Text style={styles.featureBold}>Row-Level Security: </Text>
                Postings and private discussions guarded by PostgreSQL database policies.
              </Text>
            </View>
          </View>

          {/* Credits */}
          <View style={styles.footerInfo}>
            <Text style={styles.footerText}>Designed & Built for SRM University Network</Text>
            <Text style={styles.copyrightText}>© 2026 UniConnect. All rights reserved.</Text>
          </View>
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
  heroCard: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 16,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    marginBottom: 16,
  },
  logoBadge: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: FONTS.bold as any,
    color: COLORS.primaryDark,
    letterSpacing: -0.5,
  },
  heroAccent: {
    color: COLORS.accentOrange,
  },
  heroSubtitle: {
    fontSize: 12.5,
    color: COLORS.mutedText,
    marginTop: 4,
  },
  versionChip: {
    marginTop: 14,
    backgroundColor: COLORS.lightBeige,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
  },
  versionText: {
    fontSize: 11,
    fontWeight: FONTS.semibold as any,
    color: COLORS.secondaryText,
  },
  card: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 16,
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 11,
    fontWeight: FONTS.bold as any,
    color: COLORS.primaryBrown,
    letterSpacing: 0.8,
  },
  cardBody: {
    fontSize: 13,
    color: COLORS.secondaryText,
    lineHeight: 20,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 8,
  },
  bullet: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: COLORS.accentOrange,
    marginTop: 7,
  },
  featureText: {
    flex: 1,
    fontSize: 12.5,
    color: COLORS.secondaryText,
    lineHeight: 18,
  },
  featureBold: {
    fontWeight: FONTS.bold as any,
    color: COLORS.darkText,
  },
  footerInfo: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  footerText: {
    fontSize: 12,
    color: COLORS.mutedText,
  },
  copyrightText: {
    fontSize: 11,
    color: COLORS.mutedText,
    marginTop: 4,
  },
});
