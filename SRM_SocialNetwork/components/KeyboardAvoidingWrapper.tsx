import React, { useCallback, useRef } from 'react';
import {
  findNodeHandle,
  Keyboard,
  Platform,
  StyleSheet,
  TouchableWithoutFeedback,
  View,
  type LayoutChangeEvent,
  type ViewProps,
} from 'react-native';
import {
  KeyboardControllerNative,
  useKeyboardHandler,
  useWindowDimensions,
} from 'react-native-keyboard-controller';
import Reanimated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

export interface KeyboardAvoidingWrapperProps extends ViewProps {
  children: React.ReactNode;
  /** Tapping empty space dismisses the keyboard. */
  dismissOnTouchOutside?: boolean;
  /** Extra space kept between the keyboard and the content while the keyboard is open. */
  keyboardVerticalOffset?: number;
}

/**
 * Keeps its content above the software keyboard, on every device.
 *
 * Why not RN's Keyboard events + measureInWindow: on Android, RN reports the keyboard's top
 * from getWindowVisibleDisplayFrame() while Fabric's measureInWindow is relative to the root
 * view. With edge-to-edge (on in this app, enforced from Android 15) the two disagree by a
 * device-dependent amount, so the composer ended up partly under the keyboard.
 *
 * Instead both numbers come from react-native-keyboard-controller, which reads the IME insets
 * natively: the keyboard's height from the bottom of the window, and this view's position on
 * screen. Padding = exactly the overlap, animated frame by frame with the keyboard:
 *   - the OS already resized the window  -> overlap 0, nothing added (no double gap)
 *   - edge-to-edge / no resize           -> overlap = the part of the keyboard over us
 *   - suggestion bar or emoji panel      -> the keyboard reports a new height, we follow it
 *   - hidden                             -> back to 0, so no blank space is left behind
 * The position is re-measured every time the keyboard starts opening, so a screen that was
 * still sliding in when it laid out (modals) is measured where it actually ended up.
 * Padding sits inside the view, so the frame being measured never moves because of it.
 * On web there is no software keyboard and the library reports nothing: padding stays 0.
 */
export const KeyboardAvoidingWrapper: React.FC<KeyboardAvoidingWrapperProps> = ({
  children,
  dismissOnTouchOutside = false,
  keyboardVerticalOffset = 0,
  style,
  onLayout,
  ...rest
}) => {
  const ref = useRef<View>(null);
  const { height: windowHeight } = useWindowDimensions();
  // Bottom edge of this view on screen; null until measured.
  const frameBottom = useSharedValue<number | null>(null);
  // Keyboard height once fully open, and how far open it is right now (0..1).
  const keyboardHeight = useSharedValue(0);
  const progress = useSharedValue(0);

  const measure = useCallback(() => {
    // No software keyboard on web (and no findNodeHandle there).
    if (Platform.OS === 'web') return;
    const tag = findNodeHandle(ref.current);
    if (tag === null) return;
    KeyboardControllerNative.viewPositionInWindow(tag)
      .then(({ y, height }) => {
        frameBottom.value = y + height;
      })
      .catch(() => undefined);
  }, [frameBottom]);

  useKeyboardHandler(
    {
      onStart: (e) => {
        'worklet';
        if (e.height > 0) {
          keyboardHeight.value = e.height;
          runOnJS(measure)();
        }
      },
      onMove: (e) => {
        'worklet';
        progress.value = e.progress;
      },
      onInteractive: (e) => {
        'worklet';
        progress.value = e.progress;
      },
      onEnd: (e) => {
        'worklet';
        progress.value = e.progress;
        if (e.height > 0) keyboardHeight.value = e.height;
      },
    },
    [measure],
  );

  const animatedStyle = useAnimatedStyle(() => {
    const bottom = frameBottom.value;
    if (bottom === null || progress.value === 0) return { paddingBottom: 0 };
    const overlap = bottom - (windowHeight - keyboardHeight.value);
    return { paddingBottom: overlap > 0 ? (overlap + keyboardVerticalOffset) * progress.value : 0 };
  }, [windowHeight, keyboardVerticalOffset]);

  // A layout change (header appearing, rotation, window resized by the OS) moves our bottom edge.
  const handleLayout = (event: LayoutChangeEvent) => {
    onLayout?.(event);
    measure();
  };

  // Not on web: there is no software keyboard to dismiss, and there the touchable also
  // receives the click that focuses an input - and would blur it straight away.
  const content = dismissOnTouchOutside && Platform.OS !== 'web' ? (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <View style={styles.fill}>{children}</View>
    </TouchableWithoutFeedback>
  ) : (
    children
  );

  return (
    <Reanimated.View
      ref={ref}
      style={[styles.fill, style, animatedStyle]}
      onLayout={handleLayout}
      {...rest}
    >
      {content}
    </Reanimated.View>
  );
};

export default KeyboardAvoidingWrapper;

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
