import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronRight, Users } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';
import { ScreenHeader } from '../components/ScreenHeader';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { SearchBar } from '../components/SearchBar';
import { UserSearchResults } from '../components/UserSearchResults';
import { useAuth } from '../context/AuthContext';
import { ApiError, api } from '../lib/api';
import { toast } from '../lib/toast';
import { isVerified } from '../lib/format';
import { queryKeys } from '../lib/queryClient';
import type { UserCard } from '../types';
import { useTheme } from '../theme';

/**
 * Chat "+" -> find someone -> the right next step, without a detour through Home:
 * an existing conversation opens directly; anything else (new, pending, incoming,
 * declined) lands on their profile, where the Message action shows the matching state.
 */
export default function SearchUsersScreen() {
  const { colors } = useTheme();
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
      toast.error('Could not open this person', error instanceof ApiError ? error.message : 'Try again.');
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <SafeAreaView className="bg-background flex-1">
      <ScreenHeader title="New message" onBack={() => router.back()} />

      <KeyboardAvoidingWrapper>
        <View className="px-4 pt-3">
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
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
          ListHeaderComponent={
            canStartGroups ? (
              <Pressable
                className="bg-card border-border active:bg-secondary/60 mb-3.5 flex-row items-center gap-3 rounded-2xl border p-3 shadow-sm shadow-black/5"
                onPress={() => router.push('/create-group')}
                accessibilityRole="button"
                accessibilityLabel="Create a group"
              >
                <View className="bg-brand h-11 w-11 items-center justify-center rounded-full">
                  <Users size={18} color={colors.onAccent} />
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-bold">New group</Text>
                  <Text className="text-muted-foreground mt-0.5 text-[11.5px]">Chat with several people at once</Text>
                </View>
                <ChevronRight size={18} color={colors.mutedForeground} />
              </Pressable>
            ) : null
          }
        />
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}
