import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight } from 'lucide-react-native';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { BrandMark } from '../../components/BrandMark';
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
      {/* A soft brand wash behind the mark; purely decorative. */}
      <LinearGradient
        colors={[colors.brandSoft, colors.background]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.65 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <ScrollView contentContainerClassName="grow justify-center p-6" showsVerticalScrollIndicator={false}>
        {/* Layout classes go on inner Views: Reanimated's Animated.View does not take className. */}
        <Animated.View entering={FadeInDown.duration(520)}>
          <View className="items-center">
            <BrandMark size={96} elevated />
          </View>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(90).duration(520)}>
          <Text
            accessibilityRole="header"
            className="text-foreground mt-5 text-center text-[34px] font-extrabold tracking-tight"
          >
            Uni<Text className="text-brand text-[34px] font-extrabold">Connect</Text>
          </Text>
          <Text className="text-muted-foreground mt-1 text-center text-[10.5px] font-bold tracking-[1.6px]">
            VERIFIED ACADEMIC NETWORK
          </Text>
        </Animated.View>
        {universityName ? (
          <Animated.View entering={FadeInDown.delay(180).duration(520)}>
            <Text className="text-subtle mt-3 text-center text-[13px]">{universityName}</Text>
          </Animated.View>
        ) : null}

        {sessionExpired && (
          <View className="mt-4 rounded-xl border border-notice-border bg-notice p-3">
            <Text className="text-xs font-semibold text-notice-foreground">
              Your session expired. Sign in again to continue.
            </Text>
          </View>
        )}
      </ScrollView>

      <Animated.View entering={FadeInDown.delay(260).duration(520)}>
        <View className="px-6 pb-4 pt-2">
          <Button
            size="lg"
            className="h-[54px] rounded-2xl"
            onPress={() => router.push('/(auth)/sign-in')}
            accessibilityLabel="Continue with university email"
          >
            <Text className="text-[14.5px] font-bold">Continue with university email</Text>
            <ArrowRight size={17} color={colors.primaryForeground} />
          </Button>
          <Text className="text-muted-foreground mt-3 text-center text-[11.5px]">
            No passwords. We send a one-time code to your inbox.
          </Text>
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}
