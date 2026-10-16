import { Stack, useRouter } from 'expo-router';
import { Users } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ClubCard } from '../components/ClubCard';
import { ScreenHeader } from '../components/ScreenHeader';
import { SearchBar } from '../components/SearchBar';
import { EmptyState } from '../components/StateViews';
import { useAdminContent } from '../hooks/useAdminContent';
import { filterClubs } from '../lib/clubSearch';
import { useTheme } from '../theme';

/**
 * Clubs and societies, from the admin dashboard.
 *
 * The app's own database has no clubs table - this directory is owned entirely by the admin
 * app, which means a new club, a changed logo or a new sign-up link reaches students without
 * a release. The screen's own title is a dashboard setting too.
 *
 * Reached from the side drawer, which hides its entry when the dashboard switches clubs off.
 * Someone who still has the route open then sees an empty state rather than a broken screen.
 */
export default function ClubsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { config, clubs } = useAdminContent();
  const [query, setQuery] = useState('');

  // The same matcher Home's search bar uses (lib/clubSearch.ts), so the two can never
  // disagree about whether a club matches what was typed.
  const visible = useMemo(() => filterClubs(clubs, query), [clubs, query]);

  const title = config.clubs.label;

  return (
    <SafeAreaView className="bg-background flex-1" edges={['top']}>
      <Stack.Screen options={{ title, headerShown: false }} />
      <ScreenHeader title={title} onBack={() => router.back()} />

      {config.clubs.enabled && clubs.length > 0 ? (
        <View className="px-4 pb-2">
          <SearchBar
            value={query}
            onChangeText={setQuery}
            placeholder="Search clubs and societies..."
          />
        </View>
      ) : null}

      <FlatList
        data={config.clubs.enabled ? visible : []}
        keyExtractor={(club) => club.id}
        renderItem={({ item }) => <ClubCard club={item} />}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 110, paddingTop: 4 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <EmptyState
            icon={<Users size={28} color={colors.mutedForeground} />}
            title={
              !config.clubs.enabled
                ? 'Not available right now'
                : query.trim()
                  ? 'Nothing matches that'
                  : 'No clubs listed yet'
            }
            subtitle={
              !config.clubs.enabled
                ? 'This section has been turned off.'
                : query.trim()
                  ? 'Try a different name or category.'
                  : 'Societies and clubs will appear here once they are added.'
            }
          />
        }
      />
    </SafeAreaView>
  );
}
