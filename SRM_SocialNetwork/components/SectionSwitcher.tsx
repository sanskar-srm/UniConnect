import { GraduationCap, Sparkles } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { COLORS, FONTS } from '../constants/theme';
import type { PostSection } from '../types';

export const SECTION_META: Record<
  PostSection,
  {
    label: string;
    subtitle: string;
    accent: string;
    soft: string;
    icon: React.ComponentType<{ size: number; color: string }>;
  }
> = {
  UNILIFE: { label: 'UniLife', subtitle: 'Campus life', accent: COLORS.unilife, soft: COLORS.unilifeSoft, icon: Sparkles },
  UNILEARN: {
    label: 'UniLearn',
    subtitle: 'Study & teams',
    accent: COLORS.unilearn,
    soft: COLORS.unilearnSoft,
    icon: GraduationCap,
  },
};

const ORDER: PostSection[] = ['UNILIFE', 'UNILEARN'];
const FULL_HEIGHT = 58;
const COMPACT_HEIGHT = 40;

export function sectionPanelId(section: PostSection): string {
  return `home-panel-${section.toLowerCase()}`;
}

function sectionTabId(section: PostSection): string {
  return `home-tab-${section.toLowerCase()}`;
}

interface SectionSwitcherProps {
  value: PostSection;
  onChange: (section: PostSection) => void;
  /** Slimmer while the feed scrolls down; full again on the way up. */
  compact: boolean;
}

/**
 * The two halves of Home, side by side and equal width. The active one is filled with its
 * accent, and a pill slides between them. Accessible as a tab list (role, selected state,
 * the panel it controls); on web the arrow keys move between tabs.
 */
export function SectionSwitcher({ value, onChange, compact }: SectionSwitcherProps) {
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [focused, setFocused] = useState<PostSection | null>(null);
  const index = ORDER.indexOf(value);
  const position = useSharedValue(index);
  const slim = useSharedValue(compact ? 1 : 0);

  useEffect(() => {
    position.value = reduceMotion ? index : withTiming(index, { duration: 240 });
  }, [index, reduceMotion, position]);

  useEffect(() => {
    slim.value = reduceMotion ? (compact ? 1 : 0) : withTiming(compact ? 1 : 0, { duration: 200 });
  }, [compact, reduceMotion, slim]);

  const half = width / 2;
  const pillStyle = useAnimatedStyle(() => ({
    width: Math.max(half - 4, 0),
    transform: [{ translateX: position.value * half }],
    backgroundColor: interpolateColor(position.value, [0, 1], [COLORS.unilife, COLORS.unilearn]),
  }));
  const heightStyle = useAnimatedStyle(() => ({
    height: interpolate(slim.value, [0, 1], [FULL_HEIGHT, COMPACT_HEIGHT]),
  }));
  const subtitleStyle = useAnimatedStyle(() => ({
    opacity: 1 - slim.value,
    height: interpolate(slim.value, [0, 1], [14, 0]),
  }));

  const move = (step: number) => {
    const next = ORDER[(index + step + ORDER.length) % ORDER.length]!;
    onChange(next);
  };

  // Web only: arrow keys move between the two tabs, as a tab list should.
  const webKeys =
    Platform.OS === 'web'
      ? {
          onKeyDown: (event: { key: string; preventDefault: () => void }) => {
            if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
              event.preventDefault();
              move(event.key === 'ArrowRight' ? 1 : -1);
            }
          },
        }
      : {};

  return (
    <Animated.View
      style={[styles.track, heightStyle]}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width - 8)}
      accessibilityRole="tablist"
      {...webKeys}
    >
      {width > 0 ? <Animated.View pointerEvents="none" style={[styles.pill, pillStyle]} /> : null}
      {ORDER.map((section) => {
        const meta = SECTION_META[section];
        const active = section === value;
        const Icon = meta.icon;
        const webAria =
          Platform.OS === 'web' ? ({ 'aria-controls': sectionPanelId(section), id: sectionTabId(section) } as object) : {};
        return (
          <Pressable
            key={section}
            style={[styles.tab, focused === section && styles.tabFocused]}
            onPress={() => onChange(section)}
            onFocus={() => setFocused(section)}
            onBlur={() => setFocused((current) => (current === section ? null : current))}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${meta.label}, ${meta.subtitle}`}
            {...webAria}
          >
            <Icon size={compact ? 16 : 18} color={active ? COLORS.whiteText : meta.accent} />
            <View style={styles.tabText}>
              <Text style={[styles.label, { color: active ? COLORS.whiteText : COLORS.darkText }]}>{meta.label}</Text>
              <Animated.Text
                style={[styles.subtitle, { color: active ? 'rgba(255,255,255,0.85)' : COLORS.mutedText }, subtitleStyle]}
                numberOfLines={1}
              >
                {meta.subtitle}
              </Animated.Text>
            </View>
          </Pressable>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 4,
    overflow: 'hidden',
  },
  pill: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 14,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
  },
  tabFocused: { borderWidth: 2, borderColor: COLORS.primaryDark },
  tabText: { alignItems: 'flex-start' },
  label: { fontSize: 14.5, fontWeight: FONTS.bold as any, letterSpacing: -0.2 },
  subtitle: { fontSize: 10.5, fontWeight: FONTS.medium as any, overflow: 'hidden' },
});
