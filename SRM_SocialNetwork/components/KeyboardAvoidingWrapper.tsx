import React, { createContext, useContext } from 'react';
import {
  Keyboard,
  Platform,
  StyleSheet,
  TouchableWithoutFeedback,
  View,
  type ViewProps,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface KeyboardAvoidingWrapperProps extends ViewProps {
  children: React.ReactNode;
  /** Tapping empty space dismisses the keyboard. */
  dismissOnTouchOutside?: boolean;
  /** Extra space kept between the keyboard and the content while the keyboard is open. */
  keyboardVerticalOffset?: number;
  /** Force this instance to avoid keyboard even if root is avoiding (e.g. for iOS native modals). */
  forceAvoid?: boolean;
  /** Set to true if this screen is presented as a modal (auto-enables forceAvoid on iOS). */
  isModal?: boolean;
}

export const KeyboardAvoidingContext = createContext<{
  isRootActive: boolean;
}>({
  isRootActive: false,
});

/**
 * Root Keyboard Avoiding View:
 * Wraps the entire frontend root (Stack navigator, PortalHost for dialogs, and Toaster)
 * so that no screen, input, button, or modal in the entire app hides behind the
 * software keyboard on any mobile phone model (iOS & Android).
 *
 * It uses react-native-keyboard-controller to provide frame-perfect, native-driven
 * animations that smoothly follow the IME keyboard without lag or jumpiness.
 * By factoring in safe-area bottom insets, it ensures content sits flush with the
 * top of the keyboard across all devices (including Android edge-to-edge and iOS Home Indicator).
 */
export function RootKeyboardAvoidingView({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewProps['style'];
}) {
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingContext.Provider value={{ isRootActive: true }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'web' ? undefined : 'padding'}
        keyboardVerticalOffset={Platform.OS === 'web' ? 0 : -insets.bottom}
        style={[styles.fill, style]}
      >
        {children}
      </KeyboardAvoidingView>
    </KeyboardAvoidingContext.Provider>
  );
}

/**
 * Screen-level Keyboard Avoiding Wrapper:
 *
 * When rendered inside RootKeyboardAvoidingView, standard screens do not apply
 * duplicate padding (preventing double-jumping or 2x keyboard voids), while still
 * providing dismissOnTouchOutside and flex layout.
 *
 * For native iOS modals (presentation: 'modal') which live in a separate UIKit window
 * outside the root view hierarchy, or when standalone, it directly avoids the keyboard
 * using react-native-keyboard-controller.
 */
export const KeyboardAvoidingWrapper: React.FC<KeyboardAvoidingWrapperProps> = ({
  children,
  dismissOnTouchOutside = false,
  keyboardVerticalOffset = 0,
  forceAvoid = false,
  isModal = false,
  style,
  ...rest
}) => {
  const { isRootActive } = useContext(KeyboardAvoidingContext);
  const insets = useSafeAreaInsets();

  const shouldAvoid = forceAvoid || (isModal && Platform.OS === 'ios');

  const content = dismissOnTouchOutside && Platform.OS !== 'web' ? (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <View style={styles.fill}>{children}</View>
    </TouchableWithoutFeedback>
  ) : (
    children
  );

  // When root avoidance is active and this isn't an iOS native modal, root handles
  // the entire screen's avoidance smoothly without duplicate padding.
  if (isRootActive && !shouldAvoid) {
    return (
      <View style={[styles.fill, style]} {...rest}>
        {content}
      </View>
    );
  }

  const calculatedOffset =
    keyboardVerticalOffset - (Platform.OS === 'web' ? 0 : insets.bottom);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'web' ? undefined : 'padding'}
      keyboardVerticalOffset={calculatedOffset}
      style={[styles.fill, style]}
      {...rest}
    >
      {content}
    </KeyboardAvoidingView>
  );
};

export default KeyboardAvoidingWrapper;

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
