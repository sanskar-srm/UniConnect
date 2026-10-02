import { Search, SlidersHorizontal, X } from 'lucide-react-native';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { COLORS } from '../constants/theme';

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
  return (
    <View className="mb-3 flex-row items-center gap-2">
      <View className="flex-1 justify-center">
        <View pointerEvents="none" className="absolute left-3 z-10">
          <Search size={18} color={COLORS.mutedText} />
        </View>
        <Input
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={COLORS.mutedText}
          className="bg-secondary h-11 rounded-xl pl-10 pr-9 text-[13px] font-medium shadow-none sm:h-11"
        />
        {value.length > 0 && (
          <Pressable
            onPress={() => onChangeText('')}
            hitSlop={8}
            accessibilityLabel="Clear search"
            className="active:bg-border absolute right-3 rounded-full p-1"
          >
            <X size={14} color={COLORS.mutedText} />
          </Pressable>
        )}
      </View>

      {onFilterPress && (
        <Button
          variant={isFilterActive ? 'default' : 'outline'}
          size="icon"
          onPress={onFilterPress}
          accessibilityLabel={isFilterActive ? 'Filter feed (filter on)' : 'Filter feed'}
          className={cn('h-11 w-11 rounded-xl sm:h-11 sm:w-11', !isFilterActive && 'bg-secondary')}
        >
          <SlidersHorizontal size={18} color={isFilterActive ? COLORS.whiteText : COLORS.primaryBrown} />
        </Button>
      )}
    </View>
  );
};
