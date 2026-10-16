import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import React, { memo, useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useAdminContent } from '../hooks/useAdminContent';
import { matchClubs } from '../lib/clubSearch';
import { useTheme } from '../theme';
import { ClubResultRow } from './ClubResultRow';

/**
 * Clubs matching what was typed into Home's search bar, shown above the people results.
 *
 * WHY ABOVE. Clubs are a small, precise set - someone typing a club's name means that club,
 * and there are only ever a handful. Putting them under a page of people would be the same as
 * not having them. The cap in matchClubs is what stops them crowding out the people below.
 *
 * Each one is a compact row, the same density as the people below it, and opens the club's own
 * page (app/club/[id].tsx) - which is where the description and the sign-up links live.
 *
 * Nothing here costs a request. Clubs come from the admin content already in memory
 * (useAdminContent), so a match appears the moment it is typed, while the people search is
 * still in flight.
 *
 * Renders nothing at all when the dashboard has clubs switched off, when there is no admin
 * server configured, or when nothing matches - the same fallback as every other admin surface.
 */
export const ClubSearchResults = memo(function ClubSearchResults({ query }: { query: string }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { config, clubs } = useAdminContent();

  const enabled = config.clubs.enabled;
  const matches = useMemo(
    () => (enabled ? matchClubs(clubs, query) : []),
    [enabled, clubs, query],
  );

  if (matches.length === 0) return null;

  return (
    <View className="mb-1">
      <View className="mb-2 flex-row items-center justify-between">
        <Text className="text-muted-foreground text-[11.5px] font-bold tracking-[0.6px] uppercase">
          {config.clubs.label}
        </Text>
        <Pressable
          onPress={() => router.push('/clubs')}
          accessibilityRole="link"
          accessibilityLabel={`See all ${config.clubs.label}`}
          className="flex-row items-center gap-0.5 active:opacity-70"
        >
          <Text className="text-brand text-[12px] font-bold">See all</Text>
          <ChevronRight size={13} color={colors.brand} />
        </Pressable>
      </View>

      {matches.map((club) => (
        <ClubResultRow
          key={club.id}
          club={club}
          onPress={() => router.push({ pathname: '/club/[id]', params: { id: club.id } })}
        />
      ))}

      <Text className="text-muted-foreground mb-2 mt-1 text-[11.5px] font-bold tracking-[0.6px] uppercase">
        People
      </Text>
    </View>
  );
});
