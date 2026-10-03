import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { useColorScheme, vars } from 'nativewind';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { preferenceStorage } from '../lib/storage';
import { palettes, type ColorScheme, type Palette } from './tokens';

/** What the user picked in Settings. 'system' follows the phone's light / dark setting. */
export type ThemePreference = 'system' | 'light' | 'dark';

const PREFERENCE_KEY = 'theme';

/** Switching scheme: fade a veil in, swap every colour underneath it, fade it out. */
const VEIL_IN_MS = 150;
const VEIL_OUT_MS = 280;
/** Lets the re-render in the new scheme commit before the veil lifts. */
const SWAP_SETTLE_MS = 40;

function isPreference(value: string | null): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

/** `#RRGGBB` -> `"R G B"`, the channel form Tailwind's `<alpha-value>` needs (`bg-brand/10`). */
function channels(hex: string): string {
  const value = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16)).join(' ');
}

/** camelCase token -> `--kebab-case` CSS variable. */
function variableName(key: string): string {
  return `--${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}

function toVariables(palette: Palette) {
  return vars(
    Object.fromEntries(Object.entries(palette).map(([key, hex]) => [variableName(key), channels(hex)])),
  );
}

/**
 * Built once: the variables for each scheme never change at runtime. Exported for surfaces
 * rendered outside the root view (a Modal on web is portalled to <body>), which must set them
 * again for Tailwind colour classes to resolve.
 */
export const schemeVariables: Record<ColorScheme, ReturnType<typeof vars>> = {
  light: toVariables(palettes.light),
  dark: toVariables(palettes.dark),
};

interface ThemeValue {
  scheme: ColorScheme;
  isDark: boolean;
  /** The active palette, for values Tailwind classes cannot reach (icon colours, inline styles). */
  colors: Palette;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeValue>({
  scheme: 'light',
  isDark: false,
  colors: palettes.light,
  preference: 'system',
  setPreference: () => {},
});

/**
 * Follows the phone's light / dark setting unless the user picked one in Settings (remembered
 * across launches). The palette's CSS variables are set on one root
 * view (present from the first render, so NativeWind never has to remount it), which is what
 * makes every `bg-*` / `text-*` class switch scheme. React Navigation gets matching colours so
 * screen transitions never flash the wrong background.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { colorScheme, setColorScheme } = useColorScheme();
  const scheme: ColorScheme = colorScheme === 'dark' ? 'dark' : 'light';
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const reduceMotion = useReducedMotion();

  // Every colour in the app flips at once on a scheme change, which reads as a hard flash. A
  // full-screen veil in the destination background covers the swap instead: it fades in, the
  // scheme changes underneath, and it fades out over the re-coloured app.
  const veil = useSharedValue(0);
  const [veilColor, setVeilColor] = useState<string | null>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
  }, []);

  const swapScheme = useCallback(
    (next: ThemePreference) => {
      setColorScheme(next);
      settleTimer.current = setTimeout(() => {
        veil.value = withTiming(0, { duration: VEIL_OUT_MS, easing: Easing.out(Easing.quad) }, (finished) => {
          if (finished) runOnJS(setVeilColor)(null);
        });
      }, SWAP_SETTLE_MS);
    },
    [setColorScheme, veil],
  );

  // NativeWind owns the active scheme (it drives every `dark:` class); this only tells it
  // which one, and remembers the choice.
  const setPreference = useCallback(
    (next: ThemePreference) => {
      setPreferenceState(next);
      void preferenceStorage.write(PREFERENCE_KEY, next);

      // 'system' resolves to whatever the phone says; the current background is a fine veil then.
      const target: ColorScheme = next === 'system' ? scheme : next;
      if (reduceMotion || (next !== 'system' && target === scheme)) {
        setColorScheme(next);
        return;
      }
      if (settleTimer.current) clearTimeout(settleTimer.current);
      setVeilColor(palettes[target].background);
      veil.value = withTiming(1, { duration: VEIL_IN_MS, easing: Easing.in(Easing.quad) }, (finished) => {
        if (finished) runOnJS(swapScheme)(next);
      });
    },
    [setColorScheme, scheme, reduceMotion, veil, swapScheme],
  );

  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.value }));

  useEffect(() => {
    let cancelled = false;
    void preferenceStorage.read(PREFERENCE_KEY).then((saved) => {
      if (cancelled || !isPreference(saved) || saved === 'system') return;
      setPreferenceState(saved);
      setColorScheme(saved);
    });
    return () => {
      cancelled = true;
    };
  }, [setColorScheme]);

  const value = useMemo<ThemeValue>(
    () => ({ scheme, isDark: scheme === 'dark', colors: palettes[scheme], preference, setPreference }),
    [scheme, preference, setPreference],
  );

  const navigationTheme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    const colors = palettes[scheme];
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.brand,
        background: colors.background,
        card: colors.card,
        text: colors.foreground,
        border: colors.border,
        notification: colors.brand,
      },
    };
  }, [scheme]);

  return (
    <ThemeContext.Provider value={value}>
      <NavigationThemeProvider value={navigationTheme}>
        <View style={[styles.root, { backgroundColor: palettes[scheme].background }, schemeVariables[scheme]]}>
          {children}
          {veilColor ? (
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { backgroundColor: veilColor }, veilStyle]}
            />
          ) : null}
        </View>
      </NavigationThemeProvider>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeValue {
  return useContext(ThemeContext);
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
