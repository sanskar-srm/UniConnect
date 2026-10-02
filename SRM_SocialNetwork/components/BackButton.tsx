import { ArrowLeft, X } from 'lucide-react-native';
import React from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useTheme } from '../theme';

interface BackButtonProps {
  onPress: () => void;
  /** "close" shows an X, for modals. */
  icon?: 'back' | 'close';
  label?: string;
  className?: string;
}

/** The round back / close button used at the top-left of every screen. */
export function BackButton({ onPress, icon = 'back', label, className }: BackButtonProps) {
  const { colors } = useTheme();
  const Glyph = icon === 'close' ? X : ArrowLeft;
  return (
    <Button
      variant="secondary"
      size="icon"
      haptic="selection"
      onPress={onPress}
      accessibilityLabel={label ?? (icon === 'close' ? 'Close' : 'Go back')}
      className={cn('h-10 w-10 rounded-full sm:h-10 sm:w-10', className)}
    >
      <Glyph size={20} color={colors.secondaryForeground} strokeWidth={2.2} />
    </Button>
  );
}
