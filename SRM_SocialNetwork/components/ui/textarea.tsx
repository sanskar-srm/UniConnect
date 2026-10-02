import { useFocusRing } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useTheme } from '@/theme';
import { Platform, TextInput } from 'react-native';

function Textarea({
  className,
  multiline = true,
  numberOfLines = Platform.select({ web: 2, native: 8 }), // On web, numberOfLines also determines initial height. On native, it determines the maximum height.
  placeholderClassName,
  placeholderTextColor,
  onFocus,
  onBlur,
  ...props
}: React.ComponentProps<typeof TextInput> & React.RefAttributes<TextInput>) {
  const { colors } = useTheme();
  const focus = useFocusRing(onFocus, onBlur);
  return (
    <TextInput
      className={cn(
        'text-foreground bg-card flex min-h-16 w-full flex-row rounded-xl border px-3.5 py-2.5 font-sans text-[15px] leading-[21px]',
        focus.focused ? 'border-brand' : 'border-input',
        Platform.select({
          web: 'field-sizing-content resize-y outline-none disabled:cursor-not-allowed aria-invalid:border-destructive',
        }),
        props.editable === false && 'opacity-50',
        className
      )}
      placeholderClassName={cn('text-muted-foreground', placeholderClassName)}
      placeholderTextColor={placeholderTextColor ?? colors.mutedForeground}
      selectionColor={colors.brand}
      cursorColor={colors.brand}
      multiline={multiline}
      numberOfLines={numberOfLines}
      textAlignVertical="top"
      onFocus={focus.onFocus}
      onBlur={focus.onBlur}
      {...props}
    />
  );
}

export { Textarea };
