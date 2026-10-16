import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ExternalLink, Users } from 'lucide-react-native';
import React, { useMemo } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { ClubLogo } from '../../components/ClubLogo';
import { ScreenHeader } from '../../components/ScreenHeader';
import { EmptyState } from '../../components/StateViews';
import { useAdminContent } from '../../hooks/useAdminContent';
import { adminContentAvailable, type AdminClub } from '../../lib/adminContent';
import { cloudinaryImageUrl } from '../../lib/format';
import { useTheme } from '../../theme';

/**
 * One club, laid out like a member's profile: a cover, the logo overlapping it, the name and
 * what it does, then the things you can act on.
 *
 * There is no request behind this. Clubs arrive with the rest of the admin content
 * (useAdminContent) and are already in memory, so opening one is instant and works offline for
 * as long as that cache lives. The flip side is that a club can only be found here if it is in
 * that payload - which is why a missing one says "no longer listed" rather than pretending to
 * load forever.
 *
 * Everything on this page is owned by the admin dashboard, so a renamed club, a new logo or a
 * changed sign-up link reaches students with no app release.
 */
export default function ClubScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { config, clubs } = useAdminContent();

  const club = useMemo(() => clubs.find((row) => row.id === id) ?? null, [clubs, id]);

  // Still fetching, as opposed to fetched and genuinely absent. `useAdminContent` never errors
  // by design, so "no clubs at all yet" is the only signal that it may still be coming.
  const mayStillLoad = adminContentAvailable && clubs.length === 0;

  return (
    <SafeAreaView className="bg-background flex-1" edges={['top']}>
      <ScreenHeader title={club?.name ?? config.clubs.label} onBack={() => router.back()} />

      {club ? (
        <ScrollView
          contentContainerClassName="p-4 pb-10"
          showsVerticalScrollIndicator={false}
        >
          <ClubHeaderCard club={club} />

          {club.links.length > 0 ? (
            <View className="mt-4">
              <Text className="mb-2.5 text-[15px] font-bold">Links</Text>
              {club.links.map((link) => (
                <Button
                  key={`${club.id}-${link.url}`}
                  variant="secondary"
                  className="mb-2.5 h-12 flex-row justify-between rounded-2xl px-4"
                  onPress={() => void Linking.openURL(link.url).catch(() => undefined)}
                  accessibilityRole="link"
                  accessibilityLabel={`${club.name}: ${link.label}`}
                >
                  <Text className="text-secondary-foreground text-[14px] font-bold">{link.label}</Text>
                  <ExternalLink size={16} color={colors.secondaryForeground} />
                </Button>
              ))}
            </View>
          ) : null}
        </ScrollView>
      ) : (
        <EmptyState
          icon={<Users size={28} color={colors.mutedForeground} />}
          title={mayStillLoad ? 'Loading…' : 'This club is no longer listed'}
          subtitle={
            mayStillLoad
              ? 'Fetching the clubs directory.'
              : `It may have been removed. Open ${config.clubs.label} to see what is listed now.`
          }
        />
      )}
    </SafeAreaView>
  );
}

/** The identity block: cover, logo, name, what it is. Shaped like the profile card. */
function ClubHeaderCard({ club }: { club: AdminClub }) {
  const { colors } = useTheme();
  const [width, setWidth] = React.useState(0);

  return (
    <Card
      className="gap-0 overflow-hidden rounded-3xl p-0"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {/* The club's own cover when it has one; otherwise the same tinted band a profile uses. */}
      {club.coverUrl && width > 0 ? (
        <Image
          source={{ uri: cloudinaryImageUrl(club.coverUrl, Math.round(width * 2)) }}
          style={{ width: '100%', height: 110 }}
          contentFit="cover"
          transition={220}
          cachePolicy="memory-disk"
          recyclingKey={`${club.id}-cover`}
          accessible={false}
        />
      ) : (
        <LinearGradient
          colors={[colors.brandSoft, colors.unilearnSoft]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ height: 110 }}
          pointerEvents="none"
        />
      )}

      <View className="px-[18px] pb-[18px]">
        <View className="-mt-10 flex-row">
          <View className="bg-card rounded-2xl p-1">
            <ClubLogo club={club} size={80} />
          </View>
        </View>

        <Text className="mt-3 text-[22px] font-extrabold tracking-tight">{club.name}</Text>
        {club.category ? (
          <Text className="text-brand mt-1 text-[11.5px] font-bold uppercase tracking-[0.6px]">
            {club.category}
          </Text>
        ) : null}

        {club.description ? (
          <>
            <Separator className="bg-border/60 my-4" />
            <Text className="text-[13.5px] leading-[20px] text-subtle">{club.description}</Text>
          </>
        ) : null}
      </View>
    </Card>
  );
}
