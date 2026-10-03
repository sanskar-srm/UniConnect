const { hairlineWidth } = require('nativewind/theme');

/**
 * Every colour is a CSS variable set by theme/ThemeProvider.tsx from theme/tokens.ts (the single
 * source of truth), so classes follow the phone's light / dark setting on their own. The
 * `<alpha-value>` form keeps opacity modifiers working (`bg-brand/10`).
 */
const color = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  // Follow the system setting (the kit's few `dark:` classes then match the palette).
  // 'class' lets Settings override the system scheme on web too ('media' cannot be set by hand);
  // native follows the same choice through Appearance.
  darkMode: 'class',
  content: ['./app/**/*.{js,jsx,ts,tsx}', './components/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        border: color('border'),
        input: color('input'),
        ring: color('ring'),
        background: color('background'),
        foreground: color('foreground'),
        elevated: color('elevated'),
        subtle: color('subtle-foreground'),
        scrim: color('scrim'),
        'on-accent': color('on-accent'),
        primary: { DEFAULT: color('primary'), foreground: color('primary-foreground') },
        secondary: { DEFAULT: color('secondary'), foreground: color('secondary-foreground') },
        destructive: {
          DEFAULT: color('destructive'),
          foreground: color('destructive-foreground'),
          soft: color('destructive-soft'),
        },
        muted: { DEFAULT: color('muted'), foreground: color('muted-foreground') },
        accent: { DEFAULT: color('accent'), foreground: color('accent-foreground') },
        popover: { DEFAULT: color('elevated'), foreground: color('foreground') },
        card: { DEFAULT: color('card'), foreground: color('card-foreground') },
        brand: { DEFAULT: color('brand'), hover: color('brand-hover'), soft: color('brand-soft') },
        unilife: { DEFAULT: color('unilife'), soft: color('unilife-soft'), border: color('unilife-border') },
        unilearn: { DEFAULT: color('unilearn'), soft: color('unilearn-soft'), border: color('unilearn-border') },
        faculty: { DEFAULT: color('faculty'), soft: color('faculty-soft'), border: color('faculty-border') },
        success: { DEFAULT: color('success'), soft: color('success-soft') },
        notice: { DEFAULT: color('notice'), foreground: color('notice-foreground'), border: color('notice-border') },
        like: { DEFAULT: color('like'), soft: color('like-soft') },
        confession: { DEFAULT: color('confession'), soft: color('confession-soft') },
        tag: { DEFAULT: color('tag'), foreground: color('tag-foreground'), border: color('tag-border') },
        skeleton: { DEFAULT: color('skeleton'), highlight: color('skeleton-highlight') },
        navbar: { DEFAULT: color('navbar'), border: color('navbar-border'), ink: color('navbar-ink') },
        admin: {
          DEFAULT: color('admin'),
          soft: color('admin-soft'),
          border: color('admin-border'),
          badge: color('admin-badge'),
          ink: color('admin-badge-ink'),
        },
      },
      fontFamily: {
        // Inter is linked natively as one family; weights come from font-medium / -bold etc.
        // Native uses the first entry (the linked family); web gets the fallback stack.
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      borderRadius: {
        lg: '12px',
        md: '10px',
        sm: '8px',
        xl: '16px',
        '2xl': '20px',
        '3xl': '24px',
      },
      borderWidth: { hairline: hairlineWidth() },
      keyframes: {
        'accordion-down': { from: { height: '0' }, to: { height: 'var(--radix-accordion-content-height)' } },
        'accordion-up': { from: { height: 'var(--radix-accordion-content-height)' }, to: { height: '0' } },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },
    },
  },
  future: { hoverOnlyWhenSupported: true },
  plugins: [require('tailwindcss-animate')],
};
