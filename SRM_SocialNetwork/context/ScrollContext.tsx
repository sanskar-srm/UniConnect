import React, { createContext, useContext, useRef, useCallback, useMemo } from 'react';
import { NativeSyntheticEvent, NativeScrollEvent } from 'react-native';
import { useSharedValue, withTiming, Easing, SharedValue } from 'react-native-reanimated';

interface ScrollContextType {
  collapseProgress: SharedValue<number>; // Animated SharedValue<number>: 0 = extended, 1 = collapsed
  handleScroll: (event?: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onScrollHandler: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  expandNavbar: () => void;
  collapseNavbar: () => void;
}

const ScrollContext = createContext<ScrollContextType | null>(null);

const IDLE_TIMEOUT_MS = 3000;
const SCROLL_THRESHOLD = 8;

export const ScrollProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const collapseProgress = useSharedValue(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastOffsetY = useRef(0);

  const expandNavbar = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    collapseProgress.value = withTiming(0, {
      duration: 300,
      easing: Easing.out(Easing.cubic),
    });
  }, [collapseProgress]);

  const collapseNavbar = useCallback(() => {
    collapseProgress.value = withTiming(1, {
      duration: 250,
      easing: Easing.out(Easing.quad),
    });
  }, [collapseProgress]);

  const resetIdleTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(() => {
      // Re-expand navbar after idle period
      expandNavbar();
    }, IDLE_TIMEOUT_MS);
  }, [expandNavbar]);

  const handleScroll = useCallback(
    (event?: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!event?.nativeEvent) return;
      const currentY = event.nativeEvent.contentOffset.y;
      const diff = currentY - lastOffsetY.current;

      // At top of scroll view, always ensure navbar is expanded
      if (currentY <= 10) {
        if (collapseProgress.value !== 0) {
          expandNavbar();
        }
        lastOffsetY.current = Math.max(0, currentY);
        return;
      }

      // Scrolling down -> collapse
      if (diff > SCROLL_THRESHOLD && currentY > 25) {
        if (collapseProgress.value !== 1) {
          collapseNavbar();
        }
        resetIdleTimer();
      }
      // Scrolling up -> expand
      else if (diff < -SCROLL_THRESHOLD) {
        if (collapseProgress.value !== 0) {
          expandNavbar();
        }
        resetIdleTimer();
      }

      lastOffsetY.current = currentY;
    },
    [collapseProgress, collapseNavbar, expandNavbar, resetIdleTimer]
  );

  const onScrollHandler = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      handleScroll(event);
    },
    [handleScroll]
  );

  const value = useMemo(
    () => ({ collapseProgress, handleScroll, onScrollHandler, expandNavbar, collapseNavbar }),
    [collapseProgress, handleScroll, onScrollHandler, expandNavbar, collapseNavbar],
  );

  return <ScrollContext.Provider value={value}>{children}</ScrollContext.Provider>;
};

export const useNavbarScroll = () => {
  const context = useContext(ScrollContext);
  if (!context) {
    throw new Error('useNavbarScroll must be used within a ScrollProvider');
  }
  return context;
};
