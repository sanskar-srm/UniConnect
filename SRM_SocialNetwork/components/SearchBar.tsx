import React from 'react';
import { View, TextInput, StyleSheet, TouchableOpacity, Text } from 'react-native';
import { Search, X, SlidersHorizontal } from 'lucide-react-native';
import { COLORS, FONTS } from '../constants/theme';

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
    <View style={styles.container}>
      <View style={styles.inputWrapper}>
        <Search size={18} color={COLORS.mutedText} style={styles.searchIcon} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={COLORS.mutedText}
          style={styles.input}
        />
        {value.length > 0 && (
          <TouchableOpacity onPress={() => onChangeText('')} style={styles.clearBtn}>
            <X size={14} color={COLORS.mutedText} />
          </TouchableOpacity>
        )}
      </View>

      {onFilterPress && (
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onFilterPress}
          style={[styles.filterBtn, isFilterActive && styles.filterBtnActive]}
          accessibilityRole="button"
          accessibilityLabel={isFilterActive ? 'Filter feed (filter on)' : 'Filter feed'}
        >
          <SlidersHorizontal
            size={18}
            color={isFilterActive ? COLORS.whiteText : COLORS.primaryBrown}
          />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  inputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.lightBeige,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    paddingHorizontal: 12,
    height: 44,
  },
  searchIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 13,
    color: COLORS.darkText,
    fontWeight: FONTS.medium as any,
  },
  clearBtn: {
    padding: 4,
  },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.lightBeige,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  filterBtnActive: {
    backgroundColor: COLORS.primaryBrown,
    borderColor: COLORS.primaryDark,
  },
});
