import { haptics } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { useTheme } from '@/theme';
import { elevation, motion } from '@/theme/tokens';
import * as SwitchPrimitives from '@rn-primitives/switch';
import * as React from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

const TRACK_WIDTH = 46;
const TRACK_HEIGHT = 28;
const THUMB = 22;
const TRAVEL = TRACK_WIDTH - THUMB - 6;

/**
 * Same API as the kit's Switch (checked / onCheckedChange / disabled). The thumb springs and
 * the track cross-fades on the UI thread; a selection haptic confirms the change.
 */
function Switch({ className, checked, onCheckedChange, ...props }: React.ComponentProps<typeof SwitchPrimitives.Root>) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(checked ? 1 : 0);

  React.useEffect(() => {
    progress.value = reduceMotion ? (checked ? 1 : 0) : withSpring(checked ? 1 : 0, motion.spring.snappy);
  }, [checked, reduceMotion, progress]);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [colors.input, colors.brand]),
  }));
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * TRAVEL }],
  }));

  return (
    <SwitchPrimitives.Root
      className={cn('shrink-0 justify-center rounded-full', props.disabled && 'opacity-50', className)}
      style={styles.root}
      checked={checked}
      onCheckedChange={(next) => {
        haptics.selection();
        onCheckedChange(next);
      }}
      hitSlop={8}
      {...props}
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.track, trackStyle]} />
      <Animated.View style={[styles.thumb, elevation.sm, { backgroundColor: colors.knob }, thumbStyle]} />
    </SwitchPrimitives.Root>
  );
}

const styles = StyleSheet.create({
  root: { width: TRACK_WIDTH, height: TRACK_HEIGHT },
  track: { borderRadius: TRACK_HEIGHT / 2 },
  thumb: {
    width: THUMB,
    height: THUMB,
    marginLeft: 3,
    borderRadius: THUMB / 2,
  },
});

export { Switch };
