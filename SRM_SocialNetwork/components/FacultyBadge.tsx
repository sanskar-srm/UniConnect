import { GraduationCap } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';
import { isFaculty } from '../lib/format';
import type { UserRole } from '../types';

interface FacultyBadgeProps {
  role: UserRole | null | undefined;
  /** "sm" fits inline after a name in comments, chat and lists; "md" for profile headers. */
  size?: 'sm' | 'md';
}

/**
 * The blue Faculty badge. Renders nothing unless the role the server sent is FACULTY - it
 * has no "show" prop, so a screen cannot display it for anyone else.
 */
export const FacultyBadge: React.FC<FacultyBadgeProps> = ({ role, size = 'sm' }) => {
  if (!isFaculty(role)) return null;
  const medium = size === 'md';

  return (
    <View style={[styles.badge, medium && styles.badgeMd]} accessibilityLabel="Faculty">
      <GraduationCap size={medium ? 12 : 10} color={COLORS.whiteText} strokeWidth={2.4} />
      <Text style={[styles.text, medium && styles.textMd]}>Faculty</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.facultyBlue,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    marginLeft: 5,
    flexShrink: 0,
  },
  badgeMd: {
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 4,
  },
  text: {
    color: COLORS.whiteText,
    fontSize: 9.5,
    fontWeight: FONTS.bold as any,
    letterSpacing: 0.2,
  },
  textMd: {
    fontSize: 11.5,
  },
});
