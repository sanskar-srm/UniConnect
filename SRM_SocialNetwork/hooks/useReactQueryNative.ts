import { focusManager } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

/**
 * React Query's focus tracking is written for the web. On native, the equivalent signal is
 * AppState: this stops background polling while the app is backgrounded and refetches
 * immediately when the user comes back, so the feed is current the moment it is visible.
 */
export function useReactQueryAppState() {
  useEffect(() => {
    const onChange = (state: AppStateStatus) => {
      focusManager.setFocused(state === 'active');
    };

    const subscription = AppState.addEventListener('change', onChange);
    return () => subscription.remove();
  }, []);
}
