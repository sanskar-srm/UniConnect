import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ExternalLink } from 'lucide-react-native';
import React, { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { cloudinaryImageUrl } from '../lib/format';
import type { AdminClub } from '../lib/adminContent';
import { useTheme } from '../theme';

/**
 * One club in the directory. Tapping anywhere but a link chip opens the club's own page, the
 * same page Home's search results open - so however you reach a club, you land in one place.
 *
 * The link chips stay directly pressable: someone who came here to find the sign-up form
 * should not have to open a page to reach it. They stop the press from bubbling.
 */
export function ClubCard({ club }: { club: AdminClub }) {
  const { colors } = useTheme();
  const router = useRouter();
  const [width, setWidth] = useState(0);

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/club/[id]', params: { id: club.id } })}
      accessibilityRole="button"
      accessibilityLabel={`Open ${club.name}`}
      className="bg-card border-border active:bg-secondary/40 mb-3 overflow-hidden rounded-2xl border"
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
                onPress={(event) => {
                  // Without this the card underneath also fires and the page opens on top of
                  // the browser the link just launched.
                  event.stopPropagation();
                  void Linking.openURL(link.url).catch(() => undefined);
                }}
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
    </Pressable>
  );
}
