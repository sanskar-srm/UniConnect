import * as React from 'react';
import { Modal, PanResponder, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { schemeVariables, useTheme } from '@/theme';

interface SheetProps {
  visible: boolean;
  /** Called when the sheet is swiped down, the backdrop tapped, or Back pressed. */
  onClose: () => void;
  children: React.ReactNode;
  accessibilityLabel?: string;
}

const OPEN_MS = 280;
const CLOSE_MS = 220;
/** Dragged this far down (or flicked), the sheet closes; otherwise it springs back. */
const CLOSE_DISTANCE = 90;
const CLOSE_VELOCITY = 0.8;

/**
 * The app's bottom sheet: sized to its content (up to 85% of the screen, then it scrolls),
 * slides up over a dimmed backdrop; swipe the handle down, tap the backdrop or press Back to
 * close. Controlled like a Modal (`visible` + `onClose`).
 *
 * Built on Modal + Reanimated (the same pattern as SideDrawer) rather than
 * @gorhom/bottom-sheet, whose modal never mounted its content with this Reanimated version -
 * the filter sheet silently failed to open.
 *
 * No text inputs inside sheets (project rule - keyboard handling lives in
 * KeyboardAvoidingWrapper); sheets are for choices and confirmations.
 */
export function Sheet({ visible, onClose, children, accessibilityLabel }: SheetProps) {
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();

  // Stays mounted through the closing animation, then unmounts.
  const [mounted, setMounted] = React.useState(visible);
  const progress = useSharedValue(0);
  const dragY = useSharedValue(0);

  React.useEffect(() => {
    if (visible) {
      setMounted(true);
      dragY.value = 0;
      progress.value = withTiming(1, { duration: reduceMotion ? 0 : OPEN_MS, easing: Easing.out(Easing.cubic) });
    } else {
      progress.value = withTiming(
        0,
        { duration: reduceMotion ? 0 : CLOSE_MS, easing: Easing.in(Easing.cubic) },
        (finished) => {
          if (finished) runOnJS(setMounted)(false);
        },
      );
    }
  }, [visible, reduceMotion, progress, dragY]);

  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;

  // Drag down from the handle area to dismiss.
  const panResponder = React.useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) => gesture.dy > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_, gesture) => {
          dragY.value = Math.max(0, gesture.dy);
        },
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dy > CLOSE_DISTANCE || gesture.vy > CLOSE_VELOCITY) {
            onCloseRef.current();
          } else {
            dragY.value = withTiming(0, { duration: 180, easing: Easing.out(Easing.cubic) });
          }
        },
        onPanResponderTerminate: () => {
          dragY.value = withTiming(0, { duration: 180 });
        },
      }),
    [dragY],
  );

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 0.45]),
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(progress.value, [0, 1], [height, 0]) + dragY.value }],
  }));

  if (!mounted) return null;

  return (
    <Modal
      transparent
      visible
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      {/* A Modal renders outside the themed root view, so the colour variables go on again here. */}
      <View style={[StyleSheet.absoluteFill, schemeVariables[scheme]]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }, backdropStyle]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close"
          />
        </Animated.View>

        <Animated.View
          accessibilityViewIsModal
          accessibilityLabel={accessibilityLabel}
          style={[
            styles.sheet,
            { backgroundColor: colors.background, maxHeight: height * 0.85 },
            sheetStyle,
          ]}
        >
          <View {...panResponder.panHandlers} style={styles.handleArea}>
            <View style={[styles.handle, { backgroundColor: colors.input }]} />
          </View>
          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Math.max(insets.bottom, 12) + 8 }}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  handleArea: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 14,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
});
