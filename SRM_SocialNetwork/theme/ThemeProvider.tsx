import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { useColorScheme, vars } from 'nativewind';
import React, { createContext, useContext, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { palettes, type ColorScheme, type Palette } from './tokens';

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

/** Built once: the variables for each scheme never change at runtime. */
const schemeVariables: Record<ColorScheme, ReturnType<typeof vars>> = {
  light: toVariables(palettes.light),
  dark: toVariables(palettes.dark),
};

interface ThemeValue {
  scheme: ColorScheme;
  isDark: boolean;
  /** The active palette, for values Tailwind classes cannot reach (icon colours, inline styles). */
  colors: Palette;
}

const ThemeContext = createContext<ThemeValue>({ scheme: 'light', isDark: false, colors: palettes.light });

/**
 * Follows the phone's light / dark setting. The palette's CSS variables are set on one root
 * view (present from the first render, so NativeWind never has to remount it), which is what
 * makes every `bg-*` / `text-*` class switch scheme. React Navigation gets matching colours so
 * screen transitions never flash the wrong background.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { colorScheme } = useColorScheme();
  const scheme: ColorScheme = colorScheme === 'dark' ? 'dark' : 'light';

  const value = useMemo<ThemeValue>(
    () => ({ scheme, isDark: scheme === 'dark', colors: palettes[scheme] }),
    [scheme],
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
