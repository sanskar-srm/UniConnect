import React from 'react';
import { Pressable, View } from 'react-native';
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
    <Pressable
      onPress={onPress}
      role="button"
      aria-selected={isActive}
      className={cn(
        'mr-2 flex-row items-center rounded-full border px-3.5 py-1.5 active:opacity-80',
        isActive ? 'bg-primary border-primary' : 'bg-secondary border-border',
      )}
    >
      <Text
        className={cn(
          'text-[13px]',
          isActive ? 'font-semibold text-white' : 'text-secondary-foreground font-medium',
        )}
      >
        {label}
      </Text>
      {count !== undefined && count > 0 && (
        <View className={cn('ml-1.5 rounded-full px-1.5 py-px', isActive ? 'bg-brand' : 'bg-border')}>
          <Text className={cn('text-[11px] font-semibold', isActive ? 'text-white' : 'text-foreground')}>
            {count}
          </Text>
        </View>
      )}
    </Pressable>
  );
};
