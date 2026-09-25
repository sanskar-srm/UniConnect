import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  LayoutAnimation,
  Platform,
  StyleSheet,
  TouchableWithoutFeedback,
  View,
  type KeyboardEvent,
  type LayoutChangeEvent,
  type ViewProps,
} from 'react-native';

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
 * Why not KeyboardAvoidingView: RN's version needs a `behavior` and an offset that are right
 * for one layout on one kind of phone. Android is the worst case - with edge-to-edge (on in
 * this app, and enforced from Android 15) `adjustResize` no longer shrinks the window, so a
 * wrapper that does nothing on Android works only on phones whose OS still resizes.
 *
 * Instead this measures where its own bottom edge is on screen and where the keyboard's top
 * edge is (both platforms report it in window coordinates), and pads by exactly the overlap:
 *   - the OS already resized the window  -> overlap 0, nothing added (no double gap)
 *   - edge-to-edge / no resize           -> overlap = the part of the keyboard over us
 *   - suggestion bar or emoji panel      -> the keyboard re-reports its height, we re-measure
 *   - hidden                             -> back to 0, so no blank space is left behind
 * Padding sits inside the view, so the frame being measured never moves because of it.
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
  // Top edge of the keyboard in window coordinates; null while it is hidden.
  const keyboardTop = useRef<number | null>(null);
  const [inset, setInset] = useState(0);
  const insetRef = useRef(0);

  const apply = useCallback((next: number, event?: KeyboardEvent) => {
    if (next === insetRef.current) return;
    insetRef.current = next;
    // iOS reports the keyboard's own animation; following it keeps content glued to the keyboard.
    if (Platform.OS === 'ios' && event?.duration) {
      LayoutAnimation.configureNext({
        duration: event.duration,
        update: { duration: event.duration, type: LayoutAnimation.Types.keyboard },
      });
    }
    setInset(next);
  }, []);

  const measure = useCallback(
    (event?: KeyboardEvent) => {
      const top = keyboardTop.current;
      const node = ref.current;
      if (top === null || !node) {
        apply(0, event);
        return;
      }
      node.measureInWindow((_x, y, _width, height) => {
        const overlap = Math.max(0, Math.round(y + height - top));
        apply(overlap > 0 ? overlap + keyboardVerticalOffset : 0, event);
      });
    },
    [apply, keyboardVerticalOffset],
  );

  useEffect(() => {
    const onShow = (event: KeyboardEvent) => {
      const { screenY, height } = event.endCoordinates;
      // iOS with "Prefer Cross-Fade Transitions" reports 0; an undocked iPad keyboard has no
      // height over the content. Neither covers anything.
      keyboardTop.current = screenY > 0 && height > 0 ? screenY : null;
      measure(event);
    };
    const onHide = (event?: KeyboardEvent) => {
      keyboardTop.current = null;
      measure(event);
    };

    // iOS announces changes before they animate; Android reports after the fact and re-sends
    // keyboardDidShow whenever the keyboard's height changes while open.
    const subscriptions =
      Platform.OS === 'ios'
        ? [
            Keyboard.addListener('keyboardWillChangeFrame', onShow),
            Keyboard.addListener('keyboardWillHide', onHide),
          ]
        : [
            Keyboard.addListener('keyboardDidShow', onShow),
            Keyboard.addListener('keyboardDidHide', onHide),
          ];

    // Opened while the keyboard is already up (e.g. navigating from a focused field).
    const metrics = Keyboard.isVisible() ? Keyboard.metrics() : undefined;
    if (metrics && metrics.height > 0) {
      keyboardTop.current = metrics.screenY;
      requestAnimationFrame(() => measure());
    }

    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, [measure]);

  // A layout change while the keyboard is open (window resized by the OS, header appearing,
  // rotation) changes the overlap, so measure again.
  const handleLayout = (event: LayoutChangeEvent) => {
    onLayout?.(event);
    if (keyboardTop.current !== null) measure();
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
    <View
      ref={ref}
      style={[styles.fill, style, inset > 0 ? { paddingBottom: inset } : null]}
      onLayout={handleLayout}
      {...rest}
    >
      {content}
    </View>
  );
};

export default KeyboardAvoidingWrapper;

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
