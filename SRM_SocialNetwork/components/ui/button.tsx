import { PressableScale, type PressableScaleProps } from '@/components/ui/pressable-scale';
import { TextClassContext } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useTheme } from '@/theme';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { ActivityIndicator, Platform, type View } from 'react-native';

const buttonVariants = cva(
  cn(
    'group shrink-0 flex-row items-center justify-center gap-2 rounded-xl shadow-none',
    Platform.select({
      web: "focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive whitespace-nowrap outline-none transition-all focus-visible:ring-[3px] disabled:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:pointer-events-none [&_svg]:shrink-0",
    })
  ),
  {
    variants: {
      variant: {
        default: cn(
          'bg-primary active:bg-primary/90 shadow-sm shadow-black/5',
          Platform.select({ web: 'hover:bg-primary/90' })
        ),
        destructive: cn(
          'bg-destructive active:bg-destructive/90 dark:bg-destructive/60 shadow-sm shadow-black/5',
          Platform.select({
            web: 'hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40',
          })
        ),
        outline: cn(
          'border-border bg-background active:bg-accent dark:bg-input/30 dark:border-input dark:active:bg-input/50 border shadow-sm shadow-black/5',
          Platform.select({
            web: 'hover:bg-accent dark:hover:bg-input/50',
          })
        ),
        secondary: cn(
          'bg-secondary active:bg-secondary/80 shadow-sm shadow-black/5',
          Platform.select({ web: 'hover:bg-secondary/80' })
        ),
        ghost: cn(
          'active:bg-accent dark:active:bg-accent/50',
          Platform.select({ web: 'hover:bg-accent dark:hover:bg-accent/50' })
        ),
        link: '',
        // Brand accents (UniConnect). `brand` is the orange call to action.
        brand: cn('bg-brand active:bg-brand-hover shadow-sm shadow-black/5', Platform.select({ web: 'hover:bg-brand-hover' })),
        unilife: cn('bg-unilife active:opacity-90 shadow-sm shadow-black/5', Platform.select({ web: 'hover:opacity-90' })),
        unilearn: cn('bg-unilearn active:opacity-90 shadow-sm shadow-black/5', Platform.select({ web: 'hover:opacity-90' })),
        'destructive-outline': cn(
          'border-destructive/40 bg-background active:bg-destructive/10 border',
          Platform.select({ web: 'hover:bg-destructive/10' })
        ),
      },
      size: {
        default: cn('h-11 px-4 py-2 sm:h-10', Platform.select({ web: 'has-[>svg]:px-3' })),
        xs: cn('h-8 gap-1 rounded-lg px-2.5', Platform.select({ web: 'has-[>svg]:px-2' })),
        sm: cn('h-9 gap-1.5 rounded-lg px-3 sm:h-9', Platform.select({ web: 'has-[>svg]:px-2.5' })),
        lg: cn('h-12 rounded-2xl px-6 sm:h-12', Platform.select({ web: 'has-[>svg]:px-4' })),
        icon: 'h-10 w-10 sm:h-9 sm:w-9',
        'icon-sm': 'h-8 w-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

const buttonTextVariants = cva(
  cn(
    'text-foreground text-sm font-semibold',
    Platform.select({ web: 'pointer-events-none transition-colors' })
  ),
  {
    variants: {
      variant: {
        default: 'text-primary-foreground',
        destructive: 'text-destructive-foreground',
        outline: cn(
          'group-active:text-accent-foreground',
          Platform.select({ web: 'group-hover:text-accent-foreground' })
        ),
        secondary: 'text-secondary-foreground',
        ghost: 'group-active:text-accent-foreground',
        link: cn(
          'text-primary group-active:underline',
          Platform.select({ web: 'underline-offset-4 hover:underline group-hover:underline' })
        ),
        brand: 'text-on-accent font-semibold',
        unilife: 'text-on-accent font-semibold',
        unilearn: 'text-on-accent font-semibold',
        'destructive-outline': 'text-destructive',
      },
      size: {
        default: '',
        xs: 'text-xs',
        sm: '',
        lg: 'text-base',
        icon: '',
        'icon-sm': '',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

type ButtonProps = PressableScaleProps &
  React.RefAttributes<View> &
  VariantProps<typeof buttonVariants> & {
    /** Shows a spinner in place of the content and blocks presses, keeping the button's size. */
    loading?: boolean;
  };

/** Spinner colour per variant: ink on outlined / ghost buttons, the button's text colour on filled ones. */
const SPINNER_ON_LIGHT = new Set(['outline', 'secondary', 'ghost', 'link', 'destructive-outline']);
const ACCENT_FILLED = new Set(['brand', 'unilife', 'unilearn']);
/** Filled buttons are primary actions: they confirm with a light haptic. */
const HAPTIC_VARIANTS = new Set(['default', 'brand', 'unilife', 'unilearn', 'destructive']);

function Button({ className, variant, size, loading = false, disabled, children, haptic, hitSlop, ...props }: ButtonProps) {
  const { colors } = useTheme();
  const key = variant ?? 'default';
  const spinnerColor = SPINNER_ON_LIGHT.has(key)
    ? colors.subtleForeground
    : ACCENT_FILLED.has(key)
      ? colors.onAccent
      : key === 'destructive'
        ? colors.destructiveForeground
        : colors.primaryForeground;
  return (
    <TextClassContext.Provider value={buttonTextVariants({ variant, size })}>
      <PressableScale
        className={cn(loading ? 'opacity-80' : disabled && 'opacity-50', buttonVariants({ variant, size }), className)}
        role="button"
        disabled={disabled || loading}
        aria-busy={loading}
        haptic={haptic ?? (HAPTIC_VARIANTS.has(key) ? 'light' : false)}
        hitSlop={hitSlop ?? 4}
        {...props}
      >
        {loading ? <ActivityIndicator size="small" color={spinnerColor} /> : children}
      </PressableScale>
    </TextClassContext.Provider>
  );
}

export { Button, buttonTextVariants, buttonVariants };
export type { ButtonProps };
