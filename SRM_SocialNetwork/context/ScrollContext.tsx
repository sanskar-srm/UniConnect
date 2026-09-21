import React, { createContext, useContext, useRef, useCallback } from 'react';
import { NativeSyntheticEvent, NativeScrollEvent } from 'react-native';
import { useSharedValue, withTiming, Easing } from 'react-native-reanimated';

interface ScrollContextType {
  collapseProgress: any; // Animated SharedValue<number>: 0 = extended, 1 = collapsed
  handleScroll: (event?: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onScrollHandler: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
}

const ScrollContext = createContext<ScrollContextType | null>(null);

const IDLE_TIMEOUT_MS = 3000;

export const ScrollProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const collapseProgress = useSharedValue(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetIdleTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(() => {
      // Re-expand navbar to centered, full-width state
      collapseProgress.value = withTiming(0, {
        duration: 400,
        easing: Easing.out(Easing.cubic),
      });
    }, IDLE_TIMEOUT_MS);
  }, [collapseProgress]);

  const handleScroll = useCallback(
    (event?: NativeSyntheticEvent<NativeScrollEvent>) => {
      // Collapse navbar to active-icon pill on left side
      if (collapseProgress.value !== 1) {
        collapseProgress.value = withTiming(1, {
          duration: 250,
          easing: Easing.out(Easing.quad),
        });
      }

      resetIdleTimer();
    },
    [collapseProgress, resetIdleTimer]
  );

  const onScrollHandler = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      handleScroll(event);
    },
    [handleScroll]
  );

  return (
    <ScrollContext.Provider value={{ collapseProgress, handleScroll, onScrollHandler }}>
      {children}
    </ScrollContext.Provider>
  );
};

export const useNavbarScroll = () => {
  const context = useContext(ScrollContext);
  if (!context) {
    throw new Error('useNavbarScroll must be used within a ScrollProvider');
  }
  return context;
};
