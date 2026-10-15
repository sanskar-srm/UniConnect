import { Image } from 'expo-image';
import { Stack, useRouter } from 'expo-router';
import { ExternalLink, Users } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { FlatList, Linking, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { ScreenHeader } from '../components/ScreenHeader';
import { SearchBar } from '../components/SearchBar';
import { EmptyState } from '../components/StateViews';
import { useAdminContent } from '../hooks/useAdminContent';
import { cloudinaryImageUrl } from '../lib/format';
import type { AdminClub } from '../lib/adminContent';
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

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return clubs;
    return clubs.filter(
      (club) =>
        club.name.toLowerCase().includes(text) ||
        (club.category ?? '').toLowerCase().includes(text) ||
        (club.description ?? '').toLowerCase().includes(text),
    );
  }, [clubs, query]);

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

function ClubCard({ club }: { club: AdminClub }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);

  return (
    <View
      className="bg-card border-border mb-3 overflow-hidden rounded-2xl border"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {club.coverUrl && width > 0 ? (
        <Image
          source={{ uri: cloudinaryImageUrl(club.coverUrl, Math.round(width * 2)) }}
          style={{ width: '100%', aspectRatio: 16 / 6 }}
          contentFit="cover"
          transition={220}
          cachePolicy="memory-disk"
          recyclingKey={`${club.id}-cover`}
          accessible={false}
        />
      ) : null}

      <View className="gap-2 p-3.5">
        <View className="flex-row items-start gap-3">
          <View
            className={cn(
              'bg-secondary h-12 w-12 items-center justify-center overflow-hidden rounded-xl',
              club.coverUrl && '-mt-9 border-2 border-card',
            )}
          >
            {club.logoUrl ? (
              <Image
                source={{ uri: cloudinaryImageUrl(club.logoUrl, 128) }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
                transition={200}
                cachePolicy="memory-disk"
                recyclingKey={`${club.id}-logo`}
                accessible={false}
              />
            ) : (
              <Text className="text-secondary-foreground text-base font-bold">
                {club.name.charAt(0).toUpperCase()}
              </Text>
            )}
          </View>

          <View className="min-w-0 flex-1">
            <Text className="text-foreground text-[15px] font-bold" numberOfLines={2}>
              {club.name}
            </Text>
            {club.category ? (
              <Text className="text-muted-foreground mt-0.5 text-[11.5px] font-semibold">
                {club.category}
              </Text>
            ) : null}
          </View>
        </View>

        {club.description ? (
          <Text className="text-muted-foreground text-[13px] leading-[19px]">{club.description}</Text>
        ) : null}

        {club.links.length > 0 ? (
          <View className="mt-0.5 flex-row flex-wrap gap-2">
            {club.links.map((link) => (
              <Pressable
                key={`${club.id}-${link.url}`}
                onPress={() => void Linking.openURL(link.url).catch(() => undefined)}
                accessibilityRole="link"
                accessibilityLabel={`${club.name}: ${link.label}`}
                className="bg-secondary min-h-[32px] flex-row items-center gap-1.5 rounded-full px-3 active:opacity-80"
              >
                <ExternalLink size={12} color={colors.secondaryForeground} />
                <Text className="text-secondary-foreground text-[12px] font-semibold">
                  {link.label}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}
