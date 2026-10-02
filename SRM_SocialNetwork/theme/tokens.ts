/**
 * UniConnect design tokens - the single source of truth for colour, spacing, radius, type,
 * elevation and motion.
 *
 * Colours: each palette below is turned into CSS variables at the app root (theme/vars.ts),
 * and tailwind.config.js maps every Tailwind colour onto those variables. So `bg-card`,
 * `text-muted-foreground`, `border-unilife-border`... all follow the phone's light / dark
 * setting with no `dark:` prefixes. Code that needs a colour as a value (icon props, inline
 * styles) reads the same palette through `useTheme()`.
 *
 * Brand: the warm brown / orange UniConnect palette, modernised. Dark mode is a true-dark
 * warm surface stack (not grey), with every text level kept at WCAG AA on its surface.
 */

import { Platform } from 'react-native';

export type ColorScheme = 'light' | 'dark';

export interface Palette {
  /** Page background. */
  background: string;
  foreground: string;
  /** Cards, sheets, inputs. */
  card: string;
  cardForeground: string;
  /** A surface above a card (menus, popovers, the tab bar in dark mode). */
  elevated: string;
  /** Filled primary button / strongest ink. */
  primary: string;
  primaryForeground: string;
  /** Quiet tinted surface: headers, chips, pressed rows. */
  secondary: string;
  secondaryForeground: string;
  muted: string;
  /** Third text level - captions, timestamps, placeholders. */
  mutedForeground: string;
  /** Second text level - body copy that is not the main ink. */
  subtleForeground: string;
  accent: string;
  accentForeground: string;
  border: string;
  input: string;
  ring: string;
  destructive: string;
  destructiveForeground: string;
  destructiveSoft: string;
  /** The orange call to action. */
  brand: string;
  brandHover: string;
  brandSoft: string;
  unilife: string;
  unilifeSoft: string;
  unilifeBorder: string;
  unilearn: string;
  unilearnSoft: string;
  unilearnBorder: string;
  faculty: string;
  facultySoft: string;
  facultyBorder: string;
  success: string;
  successSoft: string;
  /** Warm notice banners (verification, requests). */
  notice: string;
  noticeForeground: string;
  noticeBorder: string;
  like: string;
  likeSoft: string;
  confession: string;
  confessionSoft: string;
  tag: string;
  tagForeground: string;
  tagBorder: string;
  skeleton: string;
  skeletonHighlight: string;
  /** Dimmed backdrop behind sheets and dialogs. */
  scrim: string;
  /** Floating tab bar. Dark in both schemes - it is the app's signature object. */
  navbar: string;
  navbarBorder: string;
  navbarInk: string;
  /** Ink for text and icons on filled brand / accent surfaces (white in light, dark in dark). */
  onAccent: string;
  /** Switch knobs and other white-on-anything controls. */
  knob: string;
  /** Platform admin identity: gold ink, tint, border, the badge fill and its ink, cover glow. */
  admin: string;
  adminSoft: string;
  adminBorder: string;
  adminBadge: string;
  adminBadgeInk: string;
  adminGlow: string;
}

const light: Palette = {
  background: '#FAF7F2',
  foreground: '#251A14',
  card: '#FFFFFF',
  cardForeground: '#251A14',
  elevated: '#FFFFFF',
  primary: '#4E372A',
  primaryForeground: '#FFFFFF',
  secondary: '#F4EDE4',
  secondaryForeground: '#38271E',
  muted: '#F4EDE4',
  mutedForeground: '#73615A',
  subtleForeground: '#5E4B40',
  accent: '#F4EDE4',
  accentForeground: '#38271E',
  border: '#E8DFD4',
  input: '#E2D8CC',
  ring: '#D48B55',
  destructive: '#B23A3A',
  destructiveForeground: '#FFFFFF',
  destructiveSoft: '#FDF1F1',
  brand: '#D48B55',
  brandHover: '#C87D45',
  brandSoft: '#FBEFE4',
  unilife: '#C4532F',
  unilifeSoft: '#FCEDE6',
  unilifeBorder: '#F3C9B8',
  unilearn: '#2E6F63',
  unilearnSoft: '#E4F1EE',
  unilearnBorder: '#B9D9D1',
  faculty: '#2563EB',
  facultySoft: '#EAF1FE',
  facultyBorder: '#BFD3FB',
  success: '#2E7D4F',
  successSoft: '#E7F4EC',
  notice: '#FCEFD9',
  noticeForeground: '#6E390A',
  noticeBorder: '#F5DCA8',
  like: '#D6456B',
  likeSoft: '#FBE9EE',
  confession: '#5B4B8A',
  confessionSoft: '#F1EEF9',
  tag: '#EFF5FA',
  tagForeground: '#2C4E6B',
  tagBorder: '#DEE8F0',
  skeleton: '#EDE5DB',
  skeletonHighlight: '#F6F1EA',
  scrim: '#1A120D',
  navbar: '#251A14',
  navbarBorder: '#4E372A',
  navbarInk: '#A8968A',
  onAccent: '#FFFFFF',
  knob: '#FFFFFF',
  admin: '#876010',
  adminSoft: '#FBF3DF',
  adminBorder: '#E5C46E',
  adminBadge: '#D9A93A',
  adminBadgeInk: '#2A1D05',
  adminGlow: '#F3D27A',
};

const dark: Palette = {
  background: '#0F0B09',
  foreground: '#F4EDE4',
  card: '#1A1411',
  cardForeground: '#F4EDE4',
  elevated: '#241C18',
  // Inverted in dark mode: the strongest filled button is light ink on the dark page.
  primary: '#F1E6D9',
  primaryForeground: '#1A1411',
  secondary: '#241C18',
  secondaryForeground: '#EADFD3',
  muted: '#241C18',
  mutedForeground: '#A6958A',
  subtleForeground: '#CDBEB2',
  accent: '#2C231E',
  accentForeground: '#F4EDE4',
  border: '#33291F',
  input: '#3D3128',
  ring: '#E09A66',
  destructive: '#EF6B6B',
  destructiveForeground: '#1A0E0E',
  destructiveSoft: '#3A1A1A',
  brand: '#E09A66',
  brandHover: '#EAAA7A',
  brandSoft: '#3A2617',
  unilife: '#F07B56',
  unilifeSoft: '#3A2119',
  unilifeBorder: '#5E3324',
  unilearn: '#5DBBA8',
  unilearnSoft: '#14302B',
  unilearnBorder: '#25524A',
  faculty: '#7AA5FF',
  facultySoft: '#172447',
  facultyBorder: '#2D4377',
  success: '#5CC98D',
  successSoft: '#14301F',
  notice: '#33240F',
  noticeForeground: '#F2C98A',
  noticeBorder: '#5A4019',
  like: '#FF6F92',
  likeSoft: '#3D1822',
  confession: '#B7A8EC',
  confessionSoft: '#241E38',
  tag: '#16222D',
  tagForeground: '#A9C6E0',
  tagBorder: '#22354A',
  skeleton: '#2A221D',
  skeletonHighlight: '#362C26',
  scrim: '#000000',
  navbar: '#211915',
  navbarBorder: '#3D3028',
  navbarInk: '#A6958A',
  // Bright dark-mode accents fail AA with white text; ink on them reads at 6:1+.
  onAccent: '#1A1411',
  knob: '#F7F1EA',
  admin: '#E6BE5C',
  adminSoft: '#2E2410',
  adminBorder: '#6B5320',
  adminBadge: '#E6BE5C',
  adminBadgeInk: '#2A1D05',
  adminGlow: '#5A4416',
};

export const palettes: Record<ColorScheme, Palette> = { light, dark };

/** 4-pt grid. */
export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;

/**
 * Inter, linked natively as one family (app.json, expo-font plugin), so `fontWeight` picks the
 * right file on both platforms. The web build has no linked font, so it gets a sans-serif stack
 * (without one the browser would fall back to a serif). Sizes follow a 1.125 scale around a
 * 15 px body.
 */
export const fontFamily = Platform.select({ web: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', default: 'Inter' });

export const typography = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.6 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.4 },
  headline: { fontSize: 18, lineHeight: 24, fontWeight: '700', letterSpacing: -0.2 },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '400' },
  bodyStrong: { fontSize: 15, lineHeight: 21, fontWeight: '600' },
  callout: { fontSize: 13.5, lineHeight: 19, fontWeight: '500' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  overline: { fontSize: 10.5, lineHeight: 14, fontWeight: '700', letterSpacing: 0.8 },
} as const;

/**
 * Elevation presets that look the same on iOS (shadow*) and Android (elevation). Use these as
 * inline styles rather than toggling `shadow-*` classes: a shadow class added after mount sets
 * CSS variables, which makes NativeWind remount the view (and crash in dev).
 */
export const elevation = {
  none: {},
  sm: { shadowColor: '#1A120D', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 3, elevation: 1 },
  md: { shadowColor: '#1A120D', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 3 },
  lg: { shadowColor: '#1A120D', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 24, elevation: 8 },
} as const;

/** Motion. Keep presses under 120 ms so feedback feels instant. */
export const motion = {
  duration: { fast: 120, normal: 200, slow: 300 },
  spring: {
    /** Press-in / press-out on buttons and cards. */
    press: { damping: 18, stiffness: 420, mass: 0.6 },
    /** Indicators, toggles, segmented controls. */
    snappy: { damping: 20, stiffness: 300, mass: 0.8 },
    /** Sheets and larger surfaces. */
    gentle: { damping: 22, stiffness: 180, mass: 1 },
    /** Count pops, badges, hearts. */
    bouncy: { damping: 9, stiffness: 260, mass: 0.7 },
  },
  /** Scale a pressed control springs to. */
  pressScale: 0.96,
} as const;
