import { Image } from 'expo-image';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cloudinaryImageUrl, initials, isFaculty } from '../lib/format';
import { useTheme } from '../theme';
import type { UserRole } from '../types';

interface AvatarProps {
  name: string;
  uri?: string | null;
  size?: number;
  /** Pass the person's role wherever it is known: faculty get the blue ring automatically. */
  role?: UserRole | null;
  /** Platform admin: a gold ring (takes precedence over the faculty ring). */
  admin?: boolean;
}

/**
 * The API makes avatarUrl nullable, so initials are the default, not a stock photo. The
 * initials sit underneath the photo, so they show while it loads (it then fades in over
 * 180 ms) and stay if it fails. expo-image caches photos in memory and on disk.
 */
export const Avatar: React.FC<AvatarProps> = ({ name, uri, size = 44, role, admin = false }) => {
  const { colors } = useTheme();
  // The URL that failed, not a flag: a new photo URL gets a fresh attempt.
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const faculty = isFaculty(role);
  // The ring scales with the avatar so it stays visible at 28px and is not heavy at 88px.
  const emphasis = size >= 60 ? 3 : size >= 36 ? 2.5 : 2;
  const ring = admin
    ? { borderColor: colors.adminBadge, borderWidth: emphasis }
    : faculty
      ? { borderColor: colors.faculty, borderWidth: emphasis }
      : { borderColor: colors.border, borderWidth: 1.5 };

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={admin ? `${name}, admin` : faculty ? `${name}, faculty` : name}
      className="bg-secondary items-center justify-center overflow-hidden"
      style={[{ width: size, height: size, borderRadius: size / 2 }, ring]}
    >
      <Text className="text-primary font-bold" style={{ fontSize: size * 0.36 }} importantForAccessibility="no">
        {initials(name)}
      </Text>
      {uri && uri !== failedUri ? (
        <Image
          // Cloudinary resizes to ~3x the circle (a 44 px avatar downloads ~200 px, not the original).
          source={{ uri: cloudinaryImageUrl(uri, size * 3) }}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
          contentFit="cover"
          transition={180}
          cachePolicy="memory-disk"
          recyclingKey={uri}
          onError={() => setFailedUri(uri)}
          accessible={false}
        />
      ) : null}
    </View>
  );
};
