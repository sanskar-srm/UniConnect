import { Heart } from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { haptics } from '../lib/haptics';
import { useTheme } from '../theme';

/** Two taps closer together than this are a double tap. */
const DOUBLE_TAP_MS = 280;
/** Longest burst (spring + hold + fade) plus slack; the heart unmounts after this. */
const BURST_MS = 800;

interface DoubleTapLikeProps {
  children: React.ReactNode;
  /** Like only - never unlike. Absent when the viewer cannot react (unverified account). */
  onLike?: () => void;
  /** A single tap (opening the post). Waits out the double-tap window when both are set. */
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/**
 * Double tap (double click on web) anywhere on a post's body likes it, with a heart burst.
 *
 * - It only ever likes; the caller passes the same `usePostReaction('like')` path the like
 *   button uses, with "set liked", so repeats are no-ops and nothing is ever unliked.
 * - Buttons, poll options and links inside the post are their own touchables: they take the
 *   touch, so a tap on them never reaches this. Scrolling cancels a press, so a drag is never
 *   a tap.
 * - Screen readers and keyboards get a "Like" accessibility action instead of the gesture
 *   (the like button is also always there).
 */
export function DoubleTapLike({ children, onLike, onPress, style, accessibilityLabel }: DoubleTapLikeProps) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const lastTap = useRef(0);
  const singleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const burstTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The 84px SVG heart is only mounted during a burst: a feed of cards would otherwise keep
  // one invisible heart per card in the view tree the whole time.
  const [showHeart, setShowHeart] = useState(false);
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(
    () => () => {
      if (singleTimer.current) clearTimeout(singleTimer.current);
      if (burstTimer.current) clearTimeout(burstTimer.current);
    },
    [],
  );

  const burst = useCallback(() => {
    setShowHeart(true);
    if (burstTimer.current) clearTimeout(burstTimer.current);
    burstTimer.current = setTimeout(() => {
      burstTimer.current = null;
      setShowHeart(false);
    }, BURST_MS);

    if (reduceMotion) {
      scale.value = 1;
      opacity.value = withSequence(withTiming(0.9, { duration: 80 }), withTiming(0, { duration: 420 }));
      return;
    }
    scale.value = withSequence(withSpring(1.15, { damping: 9, stiffness: 260 }), withTiming(1, { duration: 120 }));
    opacity.value = withSequence(withTiming(1, { duration: 90 }), withTiming(1, { duration: 380 }), withTiming(0, { duration: 220 }));
  }, [reduceMotion, scale, opacity]);

  const like = useCallback(() => {
    if (!onLike) return;
    haptics.medium();
    burst();
    onLike();
  }, [onLike, burst]);

  const handlePress = () => {
    const now = Date.now();
    if (onLike && now - lastTap.current < DOUBLE_TAP_MS) {
      lastTap.current = 0;
      if (singleTimer.current) {
        clearTimeout(singleTimer.current);
        singleTimer.current = null;
      }
      // A double click on web also selects the word under the pointer; that is not what the
      // user meant, so drop it. Selecting text by dragging is untouched.
      if (Platform.OS === 'web') globalThis.getSelection?.()?.removeAllRanges();
      like();
      return;
    }
    lastTap.current = now;
    if (!onPress) return;
    if (!onLike) {
      onPress();
      return;
    }
    singleTimer.current = setTimeout(() => {
      singleTimer.current = null;
      onPress();
    }, DOUBLE_TAP_MS);
  };

  const heartStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      onPress={handlePress}
      disabled={!onLike && !onPress}
      style={style}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={onPress ? 'Opens the post' : undefined}
      accessibilityActions={onLike ? [{ name: 'like', label: 'Like' }] : undefined}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'like') like();
      }}
    >
      {children}
      {showHeart ? (
        <View pointerEvents="none" style={styles.overlay}>
          <Animated.View style={heartStyle}>
            <Heart size={84} color={colors.knob} fill={colors.like} strokeWidth={1.5} />
          </Animated.View>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
