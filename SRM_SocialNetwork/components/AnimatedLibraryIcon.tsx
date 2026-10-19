import { FileQuestionMark, FileText } from 'lucide-react-native';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Text } from '@/components/ui/text';
import type { LibraryKind } from '../types';

/**
 * The moving icon on each of UniLearn's two library cards. Both are built from the same
 * parts - two "sheets" behind a glyph on a soft tile - and differ in what moves:
 *
 * - Notes: the sheets leaf out and back, like turning a page.
 * - PYQs: the sheets stay put and the question mark taps twice and settles.
 *
 * One shared value drives each card so the whole loop is a single animation on the UI thread
 * (opacity and transform only - no layout, nothing that could stutter the feed scrolling
 * behind it). The two cards start a beat apart so they do not move in lockstep, and with
 * "reduce motion" on nothing moves at all: the icon just sits in its resting pose.
 */

const CYCLE = { duration: 1700, easing: Easing.inOut(Easing.quad) };
/** Half a beat between the two cards, so the pair reads as alive rather than mechanical. */
const STAGGER_MS: Record<LibraryKind, number> = { notes: 0, pyq: 850 };

interface AnimatedLibraryIconProps {
  kind: LibraryKind;
  /** The card's accent: the glyph, the sheet outlines and the badge. */
  color: string;
  /** The card's soft tint, used for the tile behind the glyph. */
  soft: string;
  /** Ink on the accent-filled badge. */
  onAccent: string;
  size?: number;
}

export function AnimatedLibraryIcon({ kind, color, soft, onAccent, size = 48 }: AnimatedLibraryIconProps) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      progress.value = 0;
      return;
    }
    progress.value = withDelay(STAGGER_MS[kind], withRepeat(withTiming(1, CYCLE), -1, true));
  }, [kind, reduceMotion, progress]);

  const sheetWidth = size * 0.52;
  const sheetHeight = size * 0.64;

  // Notes: the two sheets fan out and come back. PYQs: they only breathe, so the question
  // mark is what the eye follows.
  const fan = kind === 'notes' ? 1 : 0.25;

  const backSheet = useAnimatedStyle(() => ({
    transform: [
      { translateX: -(2 + 5 * fan * progress.value) },
      { translateY: -(1 + 2 * fan * progress.value) },
      { rotate: `${-(5 + 9 * fan * progress.value)}deg` },
    ],
    opacity: 0.45 + 0.3 * progress.value,
  }));

  const midSheet = useAnimatedStyle(() => ({
    transform: [
      { translateX: 2 + 4 * fan * progress.value },
      { translateY: -(1 + 1.5 * fan * progress.value) },
      { rotate: `${6 + 7 * fan * progress.value}deg` },
    ],
    opacity: 0.6 + 0.3 * progress.value,
  }));

  // The glyph lifts a hair on both cards; it is what ties the two icons together.
  const glyph = useAnimatedStyle(() => ({
    transform: [{ translateY: -1.5 * progress.value }, { scale: 1 + 0.04 * progress.value }],
  }));

  // Only the PYQ card has the badge: it taps up and tilts, then settles back.
  const badge = useAnimatedStyle(() => ({
    transform: [
      { translateY: -3 * progress.value },
      { rotate: `${-8 + 16 * progress.value}deg` },
      { scale: 0.94 + 0.12 * progress.value },
    ],
  }));

  const Glyph = kind === 'notes' ? FileText : FileQuestionMark;

  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 3, backgroundColor: soft }}
      className="items-center justify-center"
      // The card itself carries the label; the icon is decoration twice over.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        style={[
          {
            position: 'absolute',
            width: sheetWidth,
            height: sheetHeight,
            borderRadius: 4,
            borderWidth: 1.4,
            borderColor: color,
          },
          backSheet,
        ]}
      />
      <Animated.View
        style={[
          {
            position: 'absolute',
            width: sheetWidth,
            height: sheetHeight,
            borderRadius: 4,
            borderWidth: 1.4,
            borderColor: color,
          },
          midSheet,
        ]}
      />
      <Animated.View style={glyph}>
        <Glyph size={size * 0.52} color={color} strokeWidth={2.1} />
      </Animated.View>

      {kind === 'pyq' ? (
        <Animated.View style={[{ position: 'absolute', right: 1, top: 1 }, badge]}>
          <View
            style={{ backgroundColor: color, minWidth: size * 0.3, height: size * 0.3, borderRadius: size * 0.15 }}
            className="items-center justify-center px-1"
          >
            <Text style={{ color: onAccent, fontSize: size * 0.19 }} className="font-extrabold">
              ?
            </Text>
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}
