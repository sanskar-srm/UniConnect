import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ArrowLeft, ChevronRight, Users } from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { SearchBar } from '../components/SearchBar';
import { UserSearchResults } from '../components/UserSearchResults';
import { COLORS, FONTS } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { ApiError, api } from '../lib/api';
import { isVerified } from '../lib/format';
import { queryKeys } from '../lib/queryClient';
import type { UserCard } from '../types';

/**
 * Chat "+" -> find someone -> the right next step, without a detour through Home:
 * an existing conversation opens directly; anything else (new, pending, incoming,
 * declined) lands on their profile, where the Message action shows the matching state.
 */
export default function SearchUsersScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const canStartGroups = user ? isVerified(user.verificationStatus) : false;

  const handleSelect = async (person: UserCard) => {
    if (resolvingId) return;
    setResolvingId(person.id);
    try {
      const profile = await queryClient.fetchQuery({
        queryKey: queryKeys.userProfile(person.id),
        queryFn: () => api.getUserProfile(person.id),
        staleTime: 0,
      });

      if (profile.relationship.status === 'conversation') {
        router.replace({ pathname: '/chat/[id]', params: { id: profile.relationship.conversationId } });
      } else {
        router.push({
          pathname: '/user/[id]',
          params: { id: person.id, compose: profile.relationship.status === 'none' ? '1' : '0' },
        });
      }
    } catch (error) {
      Alert.alert('Could not open this person', error instanceof ApiError ? error.message : 'Try again.');
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <ArrowLeft size={20} color={COLORS.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>New message</Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingWrapper>
        <View style={styles.searchWrapper}>
          <SearchBar
            value={query}
            onChangeText={setQuery}
            placeholder="Search people by name, department, university..."
          />
        </View>

        <UserSearchResults
          query={query}
          onSelect={(person) => void handleSelect(person)}
          isBusy={(person) => person.id === resolvingId}
          idleHint="Search for someone to message."
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            canStartGroups ? (
              <TouchableOpacity
                style={styles.groupRow}
                activeOpacity={0.85}
                onPress={() => router.push('/create-group')}
                accessibilityRole="button"
                accessibilityLabel="Create a group"
              >
                <View style={styles.groupIcon}>
                  <Users size={18} color={COLORS.whiteText} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.groupTitle}>New group</Text>
                  <Text style={styles.groupSubtitle}>Chat with several people at once</Text>
                </View>
                <ChevronRight size={18} color={COLORS.mutedText} />
              </TouchableOpacity>
            ) : null
          }
        />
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
  searchWrapper: { paddingHorizontal: 16, paddingTop: 12 },
  listContent: { paddingHorizontal: 16, paddingBottom: 40 },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 12,
    marginBottom: 14,
    gap: 12,
  },
  groupIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.accentOrange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupTitle: { fontSize: 14, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  groupSubtitle: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 2 },
});
