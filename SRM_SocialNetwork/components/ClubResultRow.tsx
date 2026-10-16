import { ChevronRight } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import type { AdminClub } from '../lib/adminContent';
import { ClubLogo } from './ClubLogo';
import { useTheme } from '../theme';

/**
 * One club in a search result: logo, name, what it is. Deliberately the same shape and density
 * as `UserResultRow`, because on Home the two sit in one list and a result that looks different
 * reads as a different kind of thing.
 *
 * It is a row rather than the directory's full card because there is somewhere to go now: the
 * club page carries the description and the links, so the result only has to be recognisable
 * and tappable.
 */
export function ClubResultRow({ club, onPress }: { club: AdminClub; onPress: () => void }) {
  const { colors } = useTheme();
  const subtitle = club.category ?? club.description ?? null;

  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.985}
      accessibilityRole="button"
      accessibilityLabel={`Open ${club.name}`}
      className="bg-card border-border active:bg-secondary/60 mb-2.5 flex-row items-center rounded-2xl border p-3 shadow-sm shadow-black/5"
    >
      <ClubLogo club={club} size={44} />

      <View className="ml-3 mr-2 flex-1">
        <Text className="shrink text-sm font-bold" numberOfLines={1}>
          {club.name}
        </Text>
        <Text className="text-muted-foreground mt-0.5 text-[11.5px]" numberOfLines={1}>
          <Text className="text-brand text-[9.5px] font-bold tracking-wide">CLUB</Text>
          {subtitle ? ` • ${subtitle}` : ''}
        </Text>
      </View>

      <ChevronRight size={18} color={colors.mutedForeground} />
    </PressableScale>
  );
}
