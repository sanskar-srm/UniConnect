import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';

interface FilterChipProps {
  label: string;
  isActive: boolean;
  onPress: () => void;
  count?: number;
}

export const FilterChip: React.FC<FilterChipProps> = ({ label, isActive, onPress, count }) => {
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={[
        styles.container,
        isActive ? styles.activeContainer : styles.inactiveContainer,
      ]}
    >
      <Text style={[styles.text, isActive ? styles.activeText : styles.inactiveText]}>
        {label}
      </Text>
      {count !== undefined && count > 0 && (
        <Text style={[styles.countBadge, isActive ? styles.activeCountBadge : styles.inactiveCountBadge]}>
          {count}
        </Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    marginRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  activeContainer: {
    backgroundColor: COLORS.primaryBrown,
    borderWidth: 1,
    borderColor: COLORS.primaryDark,
  },
  inactiveContainer: {
    backgroundColor: COLORS.lightBeige,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
  },
  text: {
    fontSize: 13,
    fontWeight: FONTS.medium as any,
  },
  activeText: {
    color: COLORS.whiteText,
    fontWeight: FONTS.semibold as any,
  },
  inactiveText: {
    color: COLORS.secondaryText,
  },
  countBadge: {
    fontSize: 11,
    marginLeft: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
    overflow: 'hidden',
  },
  activeCountBadge: {
    backgroundColor: COLORS.accentOrange,
    color: COLORS.whiteText,
  },
  inactiveCountBadge: {
    backgroundColor: COLORS.borderBeige,
    color: COLORS.darkText,
  },
});
