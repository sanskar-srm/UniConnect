import { cn } from '@/lib/utils';
import { useTheme } from '@/theme';
import * as React from 'react';
import { Platform, TextInput } from 'react-native';

type InputProps = React.ComponentProps<typeof TextInput> & React.RefAttributes<TextInput>;
type FocusEvent = Parameters<NonNullable<InputProps['onFocus']>>[0];
type BlurEvent = Parameters<NonNullable<InputProps['onBlur']>>[0];

/**
 * Focus is shown by the border taking the brand colour (a plain colour class, so NativeWind
 * restyles it in place - no remount). Callers' onFocus / onBlur still run.
 */
export function useFocusRing(onFocus: InputProps['onFocus'], onBlur: InputProps['onBlur']) {
  const [focused, setFocused] = React.useState(false);
  return {
    focused,
    onFocus: (event: FocusEvent) => {
      setFocused(true);
      onFocus?.(event);
    },
    onBlur: (event: BlurEvent) => {
      setFocused(false);
      onBlur?.(event);
    },
  };
}

function Input({ className, onFocus, onBlur, placeholderTextColor, ...props }: InputProps) {
  const { colors } = useTheme();
  const focus = useFocusRing(onFocus, onBlur);
  return (
    <TextInput
      className={cn(
        'bg-card text-foreground flex h-11 w-full min-w-0 flex-row items-center rounded-xl border px-3.5 py-1 font-sans text-[15px] leading-5',
        focus.focused ? 'border-brand' : 'border-input',
        props.editable === false &&
        cn(
          'opacity-50',
          Platform.select({ web: 'disabled:pointer-events-none disabled:cursor-not-allowed' })
        ),
        Platform.select({
          web: cn(
            'selection:bg-primary selection:text-primary-foreground outline-none md:text-sm',
            'aria-invalid:border-destructive'
          ),
        }),
        className
      )}
      placeholderTextColor={placeholderTextColor ?? colors.mutedForeground}
      selectionColor={colors.brand}
      cursorColor={colors.brand}
      onFocus={focus.onFocus}
      onBlur={focus.onBlur}
      {...props}
    />
  );
}

export { Input };
