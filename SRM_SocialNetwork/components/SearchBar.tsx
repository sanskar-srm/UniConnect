import { Search, SlidersHorizontal, X } from 'lucide-react-native';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useTheme } from '../theme';

interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onFilterPress?: () => void;
  isFilterActive?: boolean;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChangeText,
  placeholder = 'Search academic feed, doubts, labs...',
  onFilterPress,
  isFilterActive,
}) => {
  const { colors } = useTheme();
  return (
    <View className="mb-3 flex-row items-center gap-2">
      <View className="flex-1 justify-center">
        <View pointerEvents="none" className="absolute left-3 z-10">
          <Search size={18} color={colors.mutedForeground} />
        </View>
        <Input
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          className="bg-secondary h-11 rounded-2xl border-transparent pl-10 pr-9 text-[14px] sm:h-11"
        />
        {value.length > 0 && (
          <Pressable
            onPress={() => onChangeText('')}
            hitSlop={8}
            accessibilityLabel="Clear search"
            className="bg-muted-foreground/15 absolute right-3 rounded-full p-1"
          >
            <X size={14} color={colors.mutedForeground} />
          </Pressable>
        )}
      </View>

      {onFilterPress && (
        <Button
          variant={isFilterActive ? 'default' : 'outline'}
          size="icon"
          onPress={onFilterPress}
          accessibilityLabel={isFilterActive ? 'Filter feed (filter on)' : 'Filter feed'}
          haptic="selection"
          className={cn('h-11 w-11 rounded-2xl sm:h-11 sm:w-11', !isFilterActive && 'bg-secondary border-transparent')}
        >
          <SlidersHorizontal size={18} color={isFilterActive ? colors.primaryForeground : colors.secondaryForeground} />
        </Button>
      )}
    </View>
  );
};
