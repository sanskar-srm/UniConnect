import { useRouter } from 'expo-router';
import { ArrowRight, GraduationCap, MessagesSquare, ShieldCheck, Users } from 'lucide-react-native';
import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { useAuth } from '../../context/AuthContext';
import { useUniversities } from '../../hooks/useMeta';
import { useTheme } from '../../theme';

/**
 * First screen for anyone signed out. Everything after it is one path: email -> code ->
 * (new accounts) the Student or Faculty registration form, chosen by the server from the
 * email domain -> the app.
 */
export default function WelcomeScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { sessionExpired } = useAuth();
  const { data: universities } = useUniversities();
  const universityName = universities?.[0]?.name;

  return (
    <SafeAreaView className="bg-background flex-1">
      <ScrollView contentContainerClassName="grow justify-center p-6" showsVerticalScrollIndicator={false}>
        <View className="bg-primary h-[68px] w-[68px] items-center justify-center self-center rounded-[22px] shadow-lg shadow-black/20">
          <GraduationCap size={34} color={colors.primaryForeground} />
        </View>
        <Text className="text-secondary-foreground mt-3.5 text-center text-[30px] font-bold tracking-tight">
          Uni<Text className="text-brand text-[30px] font-bold">Connect</Text>
        </Text>
        <Text className="text-muted-foreground mt-0.5 text-center text-[10px] font-bold tracking-[1.2px]">
          VERIFIED ACADEMIC NETWORK
        </Text>
        {universityName ? (
          <Text className="mt-2.5 text-center text-[12.5px] text-subtle">{universityName}</Text>
        ) : null}

        {sessionExpired && (
          <View className="mt-4 rounded-xl border border-notice-border bg-notice p-3">
            <Text className="text-xs font-semibold text-notice-foreground">
              Your session expired. Sign in again to continue.
            </Text>
          </View>
        )}
      </ScrollView>

      <View className="px-6 pb-4 pt-2">
        <Button
          size="lg"
          className="h-[52px] rounded-2xl"
          onPress={() => router.push('/(auth)/sign-in')}
          accessibilityLabel="Continue with university email"
        >
          <Text className="text-[14.5px] font-bold">Continue with university email</Text>
          <ArrowRight size={17} color={colors.primaryForeground} />
        </Button>
        <Text className="text-muted-foreground mt-2.5 text-center text-[11px]">
          No passwords. We send a one-time code to your inbox.
        </Text>
      </View>
    </SafeAreaView>
  );
}

function Point({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <View className="flex-row py-3.5">
      <View className="bg-secondary mr-3 h-[34px] w-[34px] items-center justify-center rounded-full">{icon}</View>
      <View className="flex-1">
        <Text className="text-[13.5px] font-bold">{title}</Text>
        <Text className="text-muted-foreground mt-0.5 text-xs leading-[17px]">{body}</Text>
      </View>
    </View>
  );
}
