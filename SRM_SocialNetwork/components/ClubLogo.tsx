import { Image } from 'expo-image';
import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cloudinaryImageUrl } from '../lib/format';
import type { AdminClub } from '../lib/adminContent';

/**
 * A club's logo, or its initial when it has none - the club equivalent of `Avatar`.
 *
 * Shared by the club page, the search result row and the directory card, so a club is
 * recognisable at a glance wherever it turns up.
 */
export function ClubLogo({ club, size }: { club: AdminClub; size: number }) {
  return (
    <View
      className="bg-secondary items-center justify-center overflow-hidden rounded-2xl"
      style={{ width: size, height: size }}
    >
      {club.logoUrl ? (
        <Image
          source={{ uri: cloudinaryImageUrl(club.logoUrl, size * 2) }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
          transition={200}
          cachePolicy="memory-disk"
          recyclingKey={`${club.id}-logo`}
          accessible={false}
        />
      ) : (
        <Text
          className="text-secondary-foreground font-bold"
          style={{ fontSize: Math.round(size * 0.38) }}
        >
          {club.name.charAt(0).toUpperCase()}
        </Text>
      )}
    </View>
  );
}
