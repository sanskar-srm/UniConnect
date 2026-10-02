import { LogOut } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { FormSkeleton } from '../components/ListSkeletons';
import { ProfileForm } from '../components/ProfileForm';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme';

/**
 * Registration: the step between verifying the email code and the app. The root layout
 * sends every signed-in account with an incomplete profile here - new accounts, sign-ups
 * abandoned half-way, and accounts missing something their role now requires - and on to
 * the tabs once the save lands, so this screen never navigates itself.
 */
export default function ProfileSetupScreen() {
  const { colors } = useTheme();
  const { user, signOut } = useAuth();

  if (!user) {
    return (
      <SafeAreaView className="bg-background flex-1">
        <FormSkeleton />
      </SafeAreaView>
    );
  }
  const finishingOnly = user.profileCompletedAt !== null;

  return (
    <SafeAreaView className="bg-background flex-1">
      <View className="bg-background border-border/70 min-h-[60px] flex-row items-center border-b px-4 py-2.5">
        <View className="flex-1">
          <Text className="text-secondary-foreground text-lg font-bold">
            {finishingOnly ? 'Finish your profile' : 'Complete registration'}
          </Text>
          <Text className="text-muted-foreground mt-0.5 text-[11.5px]" numberOfLines={2}>
            {finishingOnly
              ? 'Your profile is missing something it now needs. Add it to continue.'
              : `Signed in as ${user.email}`}
          </Text>
        </View>
        <Button
          variant="destructive-outline"
          size="icon"
          onPress={() => void signOut()}
          accessibilityLabel="Sign out"
          className="h-[38px] w-[38px] rounded-full border-destructive/30 bg-destructive-soft sm:h-[38px] sm:w-[38px]"
        >
          <LogOut size={15} color={colors.destructive} />
        </Button>
      </View>

      <KeyboardAvoidingWrapper>
        <ProfileForm
          user={user}
          submitLabel={finishingOnly ? 'Save and continue' : 'Complete registration'}
          onSaved={() => undefined}
        />
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}
