import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { haptics } from '../lib/haptics';
import { useTheme } from '../theme';
import type { LibraryKind } from '../types';
import { AnimatedLibraryIcon } from './AnimatedLibraryIcon';

/**
 * The two shelves of UniLearn's library, side by side at the top of the half: Notes and PYQs.
 * Each opens its own screen (`/library/notes`, `/library/pyq`), where the documents can be
 * filtered by semester and searched.
 *
 * They sit above the department chips on purpose: material to study is what most people open
 * UniLearn for, and the feed is still right underneath.
 */

interface Shelf {
  kind: LibraryKind;
  label: string;
  subtitle: string;
  /** Palette keys, so the pair reads correctly in both light and dark. */
  tone: 'unilearn' | 'brand';
  softTone: 'unilearnSoft' | 'brandSoft';
  borderTone: 'unilearnBorder' | 'brandSoft';
}

const SHELVES: Shelf[] = [
  {
    kind: 'notes',
    label: 'Notes',
    subtitle: 'Subject notes & units',
    tone: 'unilearn',
    softTone: 'unilearnSoft',
    borderTone: 'unilearnBorder',
  },
  {
    kind: 'pyq',
    label: "PYQ's",
    subtitle: 'Past year papers',
    tone: 'brand',
    softTone: 'brandSoft',
    borderTone: 'brandSoft',
  },
];

export function LibraryShelfCards() {
  return (
    <View className="mb-3 flex-row gap-3">
      {SHELVES.map((shelf) => (
        <ShelfCard key={shelf.kind} shelf={shelf} />
      ))}
    </View>
  );
}

function ShelfCard({ shelf }: { shelf: Shelf }) {
  const router = useRouter();
  const { colors } = useTheme();
  const accent = colors[shelf.tone];

  return (
    <Pressable
      className="bg-card flex-1 rounded-2xl border p-3.5 active:opacity-90"
      style={{ borderColor: colors[shelf.borderTone] }}
      onPress={() => {
        haptics.selection();
        router.push({ pathname: '/library/[kind]', params: { kind: shelf.kind } });
      }}
      accessibilityRole="button"
      accessibilityLabel={`${shelf.label}: ${shelf.subtitle}`}
    >
      <AnimatedLibraryIcon kind={shelf.kind} color={accent} soft={colors[shelf.softTone]} onAccent={colors.onAccent} />

      <Text className="mt-2.5 text-[15px] font-extrabold tracking-tight" numberOfLines={1}>
        {shelf.label}
      </Text>
      <View className="mt-0.5 flex-row items-center">
        <Text className="text-muted-foreground shrink text-[11.5px]" numberOfLines={1}>
          {shelf.subtitle}
        </Text>
        <ChevronRight size={13} color={accent} />
      </View>
    </Pressable>
  );
}
