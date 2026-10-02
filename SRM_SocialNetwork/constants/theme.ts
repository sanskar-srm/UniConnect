import { palettes } from '../theme/tokens';

const light = palettes.light;

/**
 * @deprecated Light-mode values only, kept so existing imports keep working. New and
 * redesigned code reads colours from `useTheme().colors` (theme/), which follows dark mode.
 * Every value here comes from theme/tokens.ts - do not add hex codes.
 */
export const COLORS = {
  primaryDark: light.secondaryForeground,
  primaryBrown: light.primary,
  accentOrange: light.brand,
  accentOrangeHover: light.brandHover,
  lightBeige: light.secondary,
  borderBeige: light.input,

  darkText: light.foreground,
  secondaryText: light.subtleForeground,
  mutedText: light.mutedForeground,
  whiteText: light.onAccent,

  tagBackground: light.tag,
  tagBorder: light.tagBorder,
  tagText: light.tagForeground,
  subCardBackground: light.notice,
  grantText: light.noticeForeground,
  cardBackground: light.card,
  shadow: 'rgba(56,39,30,0.04)',
  shadowHover: 'rgba(56,39,30,0.06)',

  facultyBlue: light.faculty,
  facultyBlueSoft: light.facultySoft,
  facultyBlueBorder: light.facultyBorder,

  likeRed: light.like,
  successGreen: light.success,
  successGreenSoft: light.successSoft,
  errorRed: light.destructive,
  errorRedSoft: light.destructiveSoft,

  unilife: light.unilife,
  unilifeSoft: light.unilifeSoft,
  unilifeBorder: light.unilifeBorder,
  unilearn: light.unilearn,
  unilearnSoft: light.unilearnSoft,
  unilearnBorder: light.unilearnBorder,

  confessionInk: light.confession,
  confessionSoft: light.confessionSoft,

  skeletonBase: light.skeleton,
  skeletonHighlight: light.skeletonHighlight,
};

export const FONTS = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;
