import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../theme';

/**
 * Skeleton loading. One animated wrapper (`SkeletonBlock`) runs a single shimmer - a soft
 * highlight band sweeping across - over everything inside it; each `Bone` is a static shape.
 * So a whole card costs one UI-thread animation, not one per line. With "reduce motion" on,
 * the shimmer is off and the bones simply sit still.
 */

interface BoneProps {
  width?: DimensionValue;
  /** Omit to size by `aspectRatio` in `style`. */
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

export function Bone({ width = '100%', height, radius = 8, style }: BoneProps) {
  const { colors } = useTheme();
  return (
    <View
      style={[{ width, borderRadius: radius, backgroundColor: colors.skeleton }, height !== undefined && { height }, style]}
    />
  );
}

interface SkeletonBlockProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Read out once by screen readers; the placeholders themselves are hidden from them. */
  label?: string;
}

const SWEEP_MS = 1300;

export function SkeletonBlock({ children, style, label = 'Loading' }: SkeletonBlockProps) {
  const reduceMotion = useReducedMotion();
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const sweep = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion || width === 0) {
      cancelAnimation(sweep);
      return;
    }
    sweep.value = 0;
    sweep.value = withRepeat(withTiming(1, { duration: SWEEP_MS, easing: Easing.inOut(Easing.quad) }), -1, false);
    return () => cancelAnimation(sweep);
  }, [reduceMotion, width, sweep]);

  const band = Math.max(80, width * 0.45);
  const shimmer = useAnimatedStyle(() => ({
    transform: [{ translateX: -band + sweep.value * (width + band * 2) }],
  }));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      accessibilityState={{ busy: true }}
      style={[styles.clip, style]}
      onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}
    >
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {children}
      </View>
      {!reduceMotion && width > 0 ? (
        <Animated.View pointerEvents="none" style={[styles.band, { width: band }, shimmer]}>
          <LinearGradient
            colors={[`${colors.skeletonHighlight}00`, `${colors.skeletonHighlight}B3`, `${colors.skeletonHighlight}00`]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  band: { position: 'absolute', top: 0, bottom: 0, left: 0 },
});

export const skeletonStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
});
