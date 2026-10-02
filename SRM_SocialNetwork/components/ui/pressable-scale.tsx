import { cssInterop } from 'nativewind';
import * as React from 'react';
import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type View, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { haptics } from '@/lib/haptics';
import { motion } from '@/theme/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type ClassStyledProps = Omit<PressableProps, 'style'> & {
  /** Plain styles plus Reanimated's animated style. */
  style?: React.ComponentProps<typeof AnimatedPressable>['style'];
  /** The className styles, resolved by NativeWind (see below). */
  classStyle?: StyleProp<ViewStyle>;
};

/**
 * NativeWind resolves `className` into `classStyle`, NOT into `style`. On native it merges an
 * inline `style` into the class styles as its own rules, and with Reanimated's animated style in
 * there the class styles (flex-row, padding, colours...) were dropped. Here the two never meet
 * inside NativeWind: we put class styles first and the animated transform last ourselves.
 */
const ClassStyledAnimatedPressable = React.forwardRef<View, ClassStyledProps>(function ClassStyledAnimatedPressable(
  { classStyle, style, ...props },
  ref,
) {
  return <AnimatedPressable ref={ref} style={[classStyle, style]} {...props} />;
});
cssInterop(ClassStyledAnimatedPressable, { className: 'classStyle' });

type Haptic = keyof typeof haptics;

export type PressableScaleProps = Omit<PressableProps, 'style'> & {
  className?: string;
  style?: StyleProp<ViewStyle>;
  /** Scale while held. 1 turns the effect off (e.g. large list rows use ~0.985). */
  scaleTo?: number;
  /** Haptic fired on press (not on press-in, so a scroll that cancels the press stays silent). */
  haptic?: Haptic | false;
};

/**
 * The app's press feedback: a quick scale-down on press-in (90 ms, under the 100 ms "instant"
 * bar) and a spring back on release, both on the UI thread. NativeWind classes - including
 * `active:` - work as on a plain Pressable. With "reduce motion" on, it does not scale.
 */
export const PressableScale = React.forwardRef<View, PressableScaleProps>(function PressableScale(
  { scaleTo = motion.pressScale, haptic = false, onPressIn, onPressOut, onPress, style, disabled, ...props },
  ref,
) {
  const reduceMotion = useReducedMotion();
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.value * (1 - scaleTo) }],
  }));

  const handlePressIn = (event: GestureResponderEvent) => {
    if (!reduceMotion && scaleTo !== 1) pressed.value = withTiming(1, { duration: 90 });
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    pressed.value = withSpring(0, motion.spring.press);
    onPressOut?.(event);
  };

  const handlePress = (event: GestureResponderEvent) => {
    if (haptic) haptics[haptic]();
    onPress?.(event);
  };

  return (
    <ClassStyledAnimatedPressable
      ref={ref}
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={onPress ? handlePress : undefined}
      style={[style, animatedStyle]}
      {...props}
    />
  );
});
