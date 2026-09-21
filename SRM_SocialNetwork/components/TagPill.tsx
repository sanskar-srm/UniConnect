import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';

interface TagPillProps {
  label: string;
  onPress?: () => void;
  onRemove?: () => void;
}

export const TagPill: React.FC<TagPillProps> = ({ label, onPress, onRemove }) => {
  const content = (
    <View style={styles.pillContainer}>
      <Text style={styles.tagText}>#{label}</Text>
      {onRemove && (
        <TouchableOpacity onPress={onRemove} style={styles.removeBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.removeText}>✕</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.7} onPress={onPress}>
        {content}
      </TouchableOpacity>
    );
  }

  return content;
};

const styles = StyleSheet.create({
  pillContainer: {
    backgroundColor: COLORS.tagBackground,
    borderColor: COLORS.tagBorder,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    marginRight: 6,
    marginBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },
  tagText: {
    color: COLORS.tagText,
    fontSize: 12,
    fontWeight: FONTS.medium as any,
  },
  removeBtn: {
    marginLeft: 6,
    backgroundColor: 'rgba(44, 78, 107, 0.15)',
    borderRadius: 8,
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: {
    color: COLORS.tagText,
    fontSize: 10,
    fontWeight: 'bold',
  },
});
