import React, { useEffect } from 'react';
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
import { COLORS } from '../constants/theme';

/**
 * Skeleton loading. One animated wrapper (`SkeletonBlock`) pulses; everything inside it is a
 * static `Bone`, so a whole card costs one animation, not one per line. With "reduce motion"
 * on, the pulse is off and the bones simply sit still.
 */

interface BoneProps {
  width?: DimensionValue;
  /** Omit to size by `aspectRatio` in `style`. */
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

export function Bone({ width = '100%', height, radius = 8, style }: BoneProps) {
  return (
    <View
      style={[{ width, borderRadius: radius, backgroundColor: COLORS.skeletonBase }, height !== undefined && { height }, style]}
    />
  );
}

interface SkeletonBlockProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Read out once by screen readers; the placeholders themselves are hidden from them. */
  label?: string;
}

export function SkeletonBlock({ children, style, label = 'Loading' }: SkeletonBlockProps) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(withTiming(0.55, { duration: 800, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(pulse);
  }, [reduceMotion, pulse]);

  const animated = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      accessibilityState={{ busy: true }}
      style={style}
    >
      <Animated.View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={animated}>
        {children}
      </Animated.View>
    </View>
  );
}

export const skeletonStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
});
