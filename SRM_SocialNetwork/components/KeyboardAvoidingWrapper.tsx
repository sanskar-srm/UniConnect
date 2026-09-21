import React from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  KeyboardAvoidingViewProps,
  Platform,
  StyleProp,
  StyleSheet,
  TouchableWithoutFeedback,
  View,
  ViewStyle,
} from 'react-native';

export interface KeyboardAvoidingWrapperProps extends KeyboardAvoidingViewProps {
  children: React.ReactNode;
  dismissOnTouchOutside?: boolean;
  style?: StyleProp<ViewStyle>;
  keyboardVerticalOffset?: number;
}

/**
 * Standardized keyboard avoiding wrapper for all screens across the frontend.
 * Applies optimal platform behavior ('padding' on iOS, 'height' or undefined on Android)
 * with support for custom offsets and optional touch-outside dismissal.
 */
export const KeyboardAvoidingWrapper: React.FC<KeyboardAvoidingWrapperProps> = ({
  children,
  dismissOnTouchOutside = false,
  style = styles.container,
  behavior = Platform.OS === 'ios' ? 'padding' : undefined,
  keyboardVerticalOffset = 0,
  ...restProps
}) => {
  const content = dismissOnTouchOutside ? (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <View style={styles.container}>{children}</View>
    </TouchableWithoutFeedback>
  ) : (
    children
  );

  return (
    <KeyboardAvoidingView
      style={style}
      behavior={behavior}
      keyboardVerticalOffset={keyboardVerticalOffset}
      {...restProps}
    >
      {content}
    </KeyboardAvoidingView>
  );
};

export default KeyboardAvoidingWrapper;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
