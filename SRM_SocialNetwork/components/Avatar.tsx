import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';
import { initials } from '../lib/format';

interface AvatarProps {
  name: string;
  uri?: string | null;
  size?: number;
}

/** The API makes avatarUrl nullable, so initials are the default, not a stock photo. */
export const Avatar: React.FC<AvatarProps> = ({ name, uri, size = 44 }) => {
  const dimensions = {
    width: size,
    height: size,
    borderRadius: size / 2,
  };

  if (uri) {
    return <Image source={{ uri }} style={[styles.image, dimensions]} />;
  }

  return (
    <View style={[styles.fallback, dimensions]}>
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
