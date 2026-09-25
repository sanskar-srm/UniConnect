import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';
import { initials, isFaculty } from '../lib/format';
import type { UserRole } from '../types';

interface AvatarProps {
  name: string;
  uri?: string | null;
  size?: number;
  /** Pass the person's role wherever it is known: faculty get the blue ring automatically. */
  role?: UserRole | null;
}

/** The API makes avatarUrl nullable, so initials are the default, not a stock photo. */
export const Avatar: React.FC<AvatarProps> = ({ name, uri, size = 44, role }) => {
  const faculty = isFaculty(role);
  const dimensions = {
    width: size,
    height: size,
    borderRadius: size / 2,
  };
  // The ring scales with the avatar so it stays visible at 28px and is not heavy at 88px.
  const ring = faculty
    ? { borderColor: COLORS.facultyBlue, borderWidth: size >= 60 ? 3 : size >= 36 ? 2.5 : 2 }
    : null;

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={[styles.image, dimensions, ring]}
        accessibilityLabel={faculty ? `${name}, faculty` : name}
      />
    );
  }

  return (
    <View style={[styles.fallback, dimensions, ring]} accessibilityLabel={faculty ? `${name}, faculty` : name}>
      <Text style={[styles.initials, { fontSize: size * 0.36 }]}>{initials(name)}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  image: {
    borderWidth: 1.5,
    borderColor: COLORS.borderBeige,
    backgroundColor: COLORS.lightBeige,
  },
  fallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.lightBeige,
    borderWidth: 1.5,
    borderColor: COLORS.borderBeige,
  },
  initials: {
    color: COLORS.primaryBrown,
    fontWeight: FONTS.bold as any,
  },
});
