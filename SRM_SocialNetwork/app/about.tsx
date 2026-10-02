import { useRouter } from 'expo-router';
import { GraduationCap, ShieldCheck, Sparkles } from 'lucide-react-native';
import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { ScreenHeader } from '../components/ScreenHeader';
import { useTheme } from '../theme';

function Feature({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="mt-2 flex-row items-start gap-2">
      <View className="bg-brand mt-[7px] h-[5px] w-[5px] rounded-full" />
      <Text className="flex-1 text-[12.5px] leading-[18px] text-subtle">
        <Text className="text-[12.5px] font-bold">{title}: </Text>
        {children}
      </Text>
    </View>
  );
}

function SectionCard({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <Card className="mb-3.5 gap-0 rounded-2xl p-4">
      <View className="mb-2.5 flex-row items-center gap-2">
        {icon}
        <Text className="text-primary text-[11px] font-bold tracking-[0.8px]">{title}</Text>
      </View>
      {children}
    </Card>
  );
}

export default function AboutScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <SafeAreaView className="bg-background flex-1">
      <KeyboardAvoidingWrapper>
        <ScreenHeader
          title="About App"
          onBack={() => router.back()}
          titleClassName="text-secondary-foreground text-lg"
        />

        <ScrollView contentContainerClassName="p-4 pb-10" showsVerticalScrollIndicator={false}>
          {/* App Branding Badge */}
          <Card className="mb-4 items-center gap-0 rounded-[20px] px-4 py-7">
            <View className="bg-secondary-foreground mb-3.5 h-[72px] w-[72px] items-center justify-center rounded-[20px] shadow-lg shadow-black/25">
              <GraduationCap size={36} color={colors.onAccent} />
            </View>
            <Text className="text-secondary-foreground text-2xl font-bold tracking-tight">
              Uni<Text className="text-brand text-2xl font-bold">Connect</Text>
            </Text>
            <Text className="text-muted-foreground mt-1 text-[12.5px]">Verified Academic Network</Text>
            <Badge variant="secondary" className="border-border mt-3.5 px-3 py-1">
              <Text className="text-[11px] font-semibold text-subtle">Version 1.0.0 (Build 2026.09)</Text>
            </Badge>
          </Card>

          {/* Mission Section */}
          <SectionCard icon={<Sparkles size={18} color={colors.brand} />} title="OUR MISSION">
            <Text className="text-[13px] leading-5 text-subtle">
              UniConnect connects verified university students, faculty, and campus researchers in
              a focused academic environment. Foster campus collaboration, academic paper
              discussions, project peer reviews, and verified university announcements without social
              media noise.
            </Text>
          </SectionCard>

          {/* Highlights */}
          <SectionCard icon={<ShieldCheck size={18} color={colors.brand} />} title="SECURITY & TRUST">
            <Feature title="Domain Gated">
              Only authenticated university email domains (.edu, .ac.in, srmist.edu.in) can publish.
            </Feature>
            <Feature title="Zero Spam Policy">Strict academic categorization and campus-wide peer moderation.</Feature>
            <Feature title="Row-Level Security">
              Postings and private discussions guarded by PostgreSQL database policies.
            </Feature>
          </SectionCard>

          {/* Credits */}
          <View className="items-center py-5">
            <Text className="text-muted-foreground text-xs">Designed & Built for SRM University Network</Text>
            <Text className="text-muted-foreground mt-1 text-[11px]">© 2026 UniConnect. All rights reserved.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}
