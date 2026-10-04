import * as React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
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
  /** Called once the closing animation has finished and the sheet is gone. */
  onClosed?: () => void;
  children: React.ReactNode;
  accessibilityLabel?: string;
}

const OPEN_MS = 340;
const CLOSE_MS = 240;
/** The iOS sheet curve: a quick start that settles softly, without overshoot. */
const OPEN_EASING = Easing.bezier(0.32, 0.72, 0, 1);
const CLOSE_EASING = Easing.bezier(0.4, 0, 1, 1);
/** Dragged this far down (or flicked, in px/s), the sheet closes; otherwise it slides back. */
const CLOSE_DISTANCE = 90;
const CLOSE_VELOCITY = 800;

/**
 * The app's bottom sheet: sized to its content (up to 85% of the screen, then it scrolls),
 * slides up over a dimmed backdrop; swipe the handle down, tap the backdrop or press Back to
 * close. Controlled like a Modal (`visible` + `onClose`).
 *
 * Built on Modal + Reanimated (the same pattern as SideDrawer) rather than
 * @gorhom/bottom-sheet, whose modal never mounted its content with this Reanimated version -
 * the filter sheet silently failed to open.
 *
 * The slide starts only once the sheet has been laid out, and travels the sheet's own height
 * (not the screen's), so every frame of it is on screen. Dragging runs on the UI thread.
 *
 * No text inputs inside sheets (project rule - keyboard handling lives in
 * KeyboardAvoidingWrapper); sheets are for choices and confirmations.
 */
export function Sheet({ visible, onClose, onClosed, children, accessibilityLabel }: SheetProps) {
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();

  // Stays mounted through the closing animation, then unmounts.
  const [mounted, setMounted] = React.useState(visible);
  const [sheetHeight, setSheetHeight] = React.useState(0);
  const progress = useSharedValue(0);
  const dragY = useSharedValue(0);
  // Distance the sheet slides: off-screen until measured, then exactly its own height.
  const travel = useSharedValue(height);

  const onClosedRef = React.useRef(onClosed);
  onClosedRef.current = onClosed;
  const finishClose = React.useCallback(() => {
    setMounted(false);
    setSheetHeight(0);
    onClosedRef.current?.();
  }, []);

  const mountedRef = React.useRef(mounted);
  mountedRef.current = mounted;
  React.useEffect(() => {
    if (visible) {
      setMounted(true);
      dragY.value = 0;
    } else if (mountedRef.current) {
      progress.value = withTiming(0, { duration: reduceMotion ? 0 : CLOSE_MS, easing: CLOSE_EASING }, (finished) => {
        if (finished) runOnJS(finishClose)();
      });
    }
  }, [visible, reduceMotion, progress, dragY, finishClose]);

  // Open once the sheet has a size, so the first animated frame is also the first drawn one.
  React.useEffect(() => {
    if (!visible || sheetHeight === 0) return;
    travel.value = sheetHeight;
    progress.value = withTiming(1, { duration: reduceMotion ? 0 : OPEN_MS, easing: OPEN_EASING });
  }, [visible, sheetHeight, reduceMotion, progress, travel]);

  const onSheetLayout = React.useCallback((event: LayoutChangeEvent) => {
    const measured = Math.ceil(event.nativeEvent.layout.height);
    setSheetHeight((current) => (current === 0 ? measured : current));
  }, []);

  // Drag down from the handle area to dismiss.
  const pan = React.useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY(6)
        .failOffsetX([-12, 12])
        .onUpdate((event) => {
          dragY.value = Math.max(0, event.translationY);
        })
        .onEnd((event) => {
          if (event.translationY > CLOSE_DISTANCE || event.velocityY > CLOSE_VELOCITY) {
            runOnJS(onClose)();
          } else {
            dragY.value = withTiming(0, { duration: 200, easing: OPEN_EASING });
          }
        }),
    [dragY, onClose],
  );

  const backdropStyle = useAnimatedStyle(() => {
    const dragFade = travel.value > 0 ? Math.min(dragY.value / travel.value, 1) : 0;
    return { opacity: interpolate(progress.value, [0, 1], [0, 0.45]) * (1 - dragFade) };
  });

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * travel.value + dragY.value }],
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
      {/* A Modal renders outside the themed root view and the app's gesture root, so the
          colour variables and a gesture root go on again here. */}
      <GestureHandlerRootView style={[StyleSheet.absoluteFill, schemeVariables[scheme]]}>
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
          onLayout={onSheetLayout}
          style={[
            styles.sheet,
            { backgroundColor: colors.background, maxHeight: height * 0.85 },
            sheetStyle,
          ]}
        >
          <GestureDetector gesture={pan}>
            <View style={styles.handleArea}>
              <View style={[styles.handle, { backgroundColor: colors.input }]} />
            </View>
          </GestureDetector>
          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Math.max(insets.bottom, 12) + 8 }}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </GestureHandlerRootView>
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
