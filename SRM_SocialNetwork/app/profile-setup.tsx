import { LogOut } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { ProfileForm } from '../components/ProfileForm';
import { LoadingState } from '../components/StateViews';
import { COLORS, FONTS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';

/**
 * Registration: the step between verifying the email code and the app. The root layout
 * sends every signed-in account with an incomplete profile here - new accounts, sign-ups
 * abandoned half-way, and accounts missing something their role now requires - and on to
 * the tabs once the save lands, so this screen never navigates itself.
 */
export default function ProfileSetupScreen() {
  const { user, signOut } = useAuth();

  if (!user) return <LoadingState label="Loading..." />;
  const finishingOnly = user.profileCompletedAt !== null;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{finishingOnly ? 'Finish your profile' : 'Complete registration'}</Text>
          <Text style={styles.subtitle} numberOfLines={2}>
            {finishingOnly
              ? 'Your profile is missing something it now needs. Add it to continue.'
              : `Signed in as ${user.email}`}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.signOut}
          onPress={() => void signOut()}
          accessibilityRole="button"
          accessibilityLabel="Sign out"
        >
          <LogOut size={15} color="#B23A3A" />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingWrapper>
        <ProfileForm user={user} submitLabel={finishingOnly ? 'Save and continue' : 'Complete registration'} onSaved={() => undefined} />
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF7F2' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.lightBeige,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderBeige,
  },
  title: { fontSize: 18, fontWeight: FONTS.bold as any, color: COLORS.primaryDark },
  subtitle: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 2 },
  signOut: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: '#E8C9C9',
    backgroundColor: '#FDF4F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
