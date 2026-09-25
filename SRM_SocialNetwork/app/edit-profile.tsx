import { useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { ProfileForm } from '../components/ProfileForm';
import { LoadingState } from '../components/StateViews';
import { COLORS, FONTS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';

/** Edit your own profile. The form starts from the server's current values. */
export default function EditProfileScreen() {
  const router = useRouter();
  const { user } = useAuth();
  // Opened from a deep link or a web reload there is no screen to go back to.
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile'));

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={leave}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeft size={20} color={COLORS.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit profile</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingWrapper>
        {user ? (
          <ProfileForm user={user} submitLabel="Save changes" onSaved={leave} />
        ) : (
          <LoadingState label="Loading your profile..." />
        )}
      </KeyboardAvoidingWrapper>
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
});
