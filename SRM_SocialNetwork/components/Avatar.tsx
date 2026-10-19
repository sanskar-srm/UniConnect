import { Image } from 'expo-image';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cloudinaryImageUrl, initials, isFaculty } from '../lib/format';
import { useTheme } from '../theme';
import type { AvatarPreset, UserRole } from '../types';
import { AvatarArt } from './AvatarArt';

interface AvatarProps {
  name: string;
  uri?: string | null;
  /**
   * The built-in avatar this member picked instead of a photo. Pass it wherever the API sends
   * it (`avatarPreset`), next to `uri` - a member who chose one has no photo, so the two are
   * never both set.
   */
  preset?: AvatarPreset | null;
  size?: number;
  /** Pass the person's role wherever it is known: faculty get the blue ring automatically. */
  role?: UserRole | null;
  /** Platform admin: a gold ring (takes precedence over the faculty ring). */
  admin?: boolean;
}

/**
 * A member's picture, in order: their photo, the built-in avatar they picked instead, or their
 * initials. A photo is optional (18 Oct 2026), so the fallbacks are the normal case, not an
 * error path.
 *
 * The fallback sits underneath the photo, so it shows while the photo loads (which then fades
 * in over 180 ms) and stays if it fails. expo-image caches photos in memory and on disk.
 */
export const Avatar: React.FC<AvatarProps> = ({ name, uri, preset, size = 44, role, admin = false }) => {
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
      {preset ? (
        <AvatarArt preset={preset} size={size} />
      ) : (
        <Text className="text-primary font-bold" style={{ fontSize: size * 0.36 }} importantForAccessibility="no">
          {initials(name)}
        </Text>
      )}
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
