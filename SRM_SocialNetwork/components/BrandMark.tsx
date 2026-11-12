import { Image } from 'expo-image';
import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme';
import { elevation } from '../theme/tokens';

/**
 * The UniConnect logo, clipped to its circle. `uniconnect-logo.jpg` is a 288 px, 21 KB
 * rendition of assets/images/UniConnectIcon.png (the app icon, 735 KB) - enough for up to
 * ~96 pt at 3x without shipping the full-size file into every screen.
 */
const LOGO = require('../assets/images/uniconnect-logo.jpg');

export function BrandMark({ size = 40, elevated = false }: { size?: number; elevated?: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        { width: size, height: size, borderRadius: size / 2, borderWidth: 1, borderColor: colors.border },
        elevated && elevation.md,
      ]}
    >
      {/* The label lives on the image itself: expo-image only forwards `accessibilityLabel`
          to the rendered <img alt>, so labelling the wrapping View left the <img> without one. */}
      <Image
        source={LOGO}
        style={{ width: '100%', height: '100%', borderRadius: size / 2 }}
        contentFit="cover"
        accessible
        accessibilityRole="image"
        accessibilityLabel="UniConnect"
        alt="UniConnect"
      />
    </View>
  );
}
