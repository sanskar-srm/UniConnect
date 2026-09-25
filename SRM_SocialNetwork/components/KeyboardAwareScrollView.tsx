import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import {
  Keyboard,
  Platform,
  ScrollView,
  TextInput,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
} from 'react-native';

/** Space kept between the focused field and the edge of the visible area. */
const REVEAL_MARGIN = 20;

interface Scroller {
  scrollTo: (options: { y: number; animated?: boolean }) => void;
  getInnerViewRef?: () => unknown;
  getScrollResponder?: () => Scroller | null | undefined;
}

/**
 * Keeps the focused TextInput inside the visible part of a ScrollView or FlatList.
 *
 * KeyboardAvoidingWrapper shrinks the screen when the keyboard opens; this makes sure the
 * field being typed into is still in the (now smaller) viewport - and stays there while a
 * multiline field grows. Android's ScrollView does part of this natively, iOS does not, so
 * both are handled the same way here. Spread the returned handlers onto the scroll view and
 * pass `ref`; existing handlers are passed in so they keep working.
 */
export function useRevealFocusedInput(handlers: {
  onScroll?: ScrollViewProps['onScroll'];
  onLayout?: ScrollViewProps['onLayout'];
  onContentSizeChange?: ScrollViewProps['onContentSizeChange'];
} = {}) {
  const ref = useRef<any>(null);
  const offset = useRef(0);
  const viewport = useRef(0);

  const reveal = useCallback(() => {
    // Native only: react-native-web has no TextInput.State (and no software keyboard).
    const input = (TextInput as any).State?.currentlyFocusedInput?.() as any;
    const owner = ref.current as Scroller | null;
    const scroller = (owner?.getScrollResponder?.() ?? owner) as Scroller | null;
    const content = scroller?.getInnerViewRef?.();
    if (!input || !scroller || !content || viewport.current === 0 || !Keyboard.isVisible()) return;

    input.measureLayout(
      content,
      (_x: number, y: number, _width: number, height: number) => {
        const top = offset.current;
        const bottom = top + viewport.current;
        let target: number | null = null;
        if (y + height + REVEAL_MARGIN > bottom) {
          // Below the fold: bring its bottom (where the caret usually is) into view.
          target = y + height + REVEAL_MARGIN - viewport.current;
        } else if (y - REVEAL_MARGIN < top) {
          target = y - REVEAL_MARGIN;
        }
        if (target !== null) scroller.scrollTo({ y: Math.max(0, target), animated: true });
      },
      () => undefined,
    );
  }, []);

  // iOS resizes during the keyboard's show animation, before it counts as visible; once it
  // has finished showing, check again.
  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidShow', () => requestAnimationFrame(reveal));
    return () => subscription.remove();
  }, [reveal]);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      offset.current = event.nativeEvent.contentOffset.y;
      handlers.onScroll?.(event);
    },
    [handlers],
  );

  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      viewport.current = event.nativeEvent.layout.height;
      handlers.onLayout?.(event);
      // The keyboard wrapper just shrank (or grew) the viewport.
      requestAnimationFrame(reveal);
    },
    [handlers, reveal],
  );

  const onContentSizeChange = useCallback(
    (width: number, height: number) => {
      handlers.onContentSizeChange?.(width, height);
      // A multiline field grew with its text.
      requestAnimationFrame(reveal);
    },
    [handlers, reveal],
  );

  return {
    ref,
    reveal,
    scrollProps: {
      onScroll,
      onLayout,
      onContentSizeChange,
      scrollEventThrottle: 16,
      keyboardShouldPersistTaps: 'handled' as const,
      // iOS: drag the keyboard down to dismiss it. Android has no interactive mode, and
      // dismissing on every drag would close the keyboard whenever someone scrolls to the
      // next field - Back or the keyboard's own key dismisses it there.
      keyboardDismissMode: Platform.OS === 'ios' ? ('interactive' as const) : ('none' as const),
    },
  };
}

/** A ScrollView for forms: keyboard-dismiss behaviour plus useRevealFocusedInput. */
export const KeyboardAwareScrollView = forwardRef<ScrollView, ScrollViewProps>(function KeyboardAwareScrollView(
  { onScroll, onLayout, onContentSizeChange, children, ...rest },
  forwardedRef,
) {
  const { ref, scrollProps } = useRevealFocusedInput({ onScroll, onLayout, onContentSizeChange });
  useImperativeHandle(forwardedRef, () => ref.current as ScrollView);

  return (
    <ScrollView ref={ref} {...scrollProps} {...rest}>
      {children}
    </ScrollView>
  );
});
