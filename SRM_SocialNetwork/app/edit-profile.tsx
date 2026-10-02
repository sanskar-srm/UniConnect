import { useRouter } from 'expo-router';
import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { FormSkeleton } from '../components/ListSkeletons';
import { ProfileForm } from '../components/ProfileForm';
import { ScreenHeader } from '../components/ScreenHeader';
import { useAuth } from '../context/AuthContext';

/** Edit your own profile. The form starts from the server's current values. */
export default function EditProfileScreen() {
  const router = useRouter();
  const { user } = useAuth();
  // Opened from a deep link or a web reload there is no screen to go back to.
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile'));

  return (
    <SafeAreaView className="bg-background flex-1">
      <ScreenHeader title="Edit profile" onBack={leave} />

      <KeyboardAvoidingWrapper>
        {user ? (
          <ProfileForm user={user} submitLabel="Save changes" onSaved={leave} />
        ) : (
          <FormSkeleton label="Loading your profile" />
        )}
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}
