import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import * as React from 'react';
import { useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';

interface SheetProps {
  visible: boolean;
  /** Called when the sheet is swiped down, the backdrop tapped, or Back pressed. */
  onClose: () => void;
  children: React.ReactNode;
  accessibilityLabel?: string;
}

/**
 * The app's bottom sheet: sized to its content (up to 85% of the screen, then it scrolls),
 * springs up, swipe down / tap the dimmed backdrop / Back to close. Controlled like a Modal
 * (`visible` + `onClose`), so callers do not deal with refs.
 *
 * No text inputs inside sheets (project rule - keyboard handling lives in
 * KeyboardAvoidingWrapper); sheets are for choices and confirmations.
 */
export function Sheet({ visible, onClose, children, accessibilityLabel }: SheetProps) {
  const ref = React.useRef<BottomSheetModal>(null);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();

  React.useEffect(() => {
    if (visible) ref.current?.present();
    else ref.current?.dismiss();
  }, [visible]);

  const renderBackdrop = React.useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} opacity={0.45} pressBehavior="close" />
    ),
    [],
  );

  return (
    <BottomSheetModal
      ref={ref}
      onDismiss={onClose}
      enableDynamicSizing
      maxDynamicContentSize={height * 0.85}
      backdropComponent={renderBackdrop}
      backgroundStyle={{ backgroundColor: colors.background, borderRadius: 28 }}
      handleIndicatorStyle={{ backgroundColor: colors.input, width: 40 }}
      animateOnMount={!reduceMotion}
      accessibilityLabel={accessibilityLabel}
    >
      <BottomSheetScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Math.max(insets.bottom, 12) + 8 }}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
}
