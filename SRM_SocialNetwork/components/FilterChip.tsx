import React from 'react';
import { View } from 'react-native';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

interface FilterChipProps {
  label: string;
  isActive: boolean;
  onPress: () => void;
  count?: number;
}

export const FilterChip: React.FC<FilterChipProps> = ({ label, isActive, onPress, count }) => {
  return (
    <PressableScale
      onPress={onPress}
      haptic="selection"
      role="button"
      aria-selected={isActive}
      accessibilityState={{ selected: isActive }}
      hitSlop={{ top: 6, bottom: 6 }}
      className={cn(
        'mr-2 min-h-[34px] flex-row items-center rounded-full border px-3.5',
        isActive ? 'bg-primary border-primary' : 'bg-card border-border',
      )}
    >
      <Text
        className={cn(
          'text-[13px]',
          isActive ? 'text-primary-foreground font-semibold' : 'text-secondary-foreground font-medium',
        )}
      >
        {label}
      </Text>
      {count !== undefined && count > 0 && (
        <View className={cn('ml-1.5 rounded-full px-1.5 py-px', isActive ? 'bg-brand' : 'bg-secondary')}>
          <Text className={cn('text-[11px] font-semibold', isActive ? 'text-on-accent' : 'text-foreground')}>
            {count}
          </Text>
        </View>
      )}
    </PressableScale>
  );
};
