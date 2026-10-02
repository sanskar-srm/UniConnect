import React from 'react';
import { Avatar as AvatarRoot, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { initials, isFaculty } from '../lib/format';
import type { UserRole } from '../types';
import { useTheme } from '../theme';

interface AvatarProps {
  name: string;
  uri?: string | null;
  size?: number;
  /** Pass the person's role wherever it is known: faculty get the blue ring automatically. */
  role?: UserRole | null;
}

/**
 * The API makes avatarUrl nullable, so initials are the default, not a stock photo. Initials
 * also show while the photo loads and if it fails to load.
 */
export const Avatar: React.FC<AvatarProps> = ({ name, uri, size = 44, role }) => {
  const { colors } = useTheme();
  const faculty = isFaculty(role);
  // The ring scales with the avatar so it stays visible at 28px and is not heavy at 88px.
  const ring = faculty
    ? { borderColor: colors.faculty, borderWidth: size >= 60 ? 3 : size >= 36 ? 2.5 : 2 }
    : { borderColor: colors.input, borderWidth: 1.5 };

  return (
    <AvatarRoot
      alt={faculty ? `${name}, faculty` : name}
      className="bg-secondary"
      style={[{ width: size, height: size, borderRadius: size / 2 }, ring]}
    >
      {uri ? <AvatarImage source={{ uri }} /> : null}
      <AvatarFallback className="bg-secondary">
        <Text className="text-primary font-bold" style={{ fontSize: size * 0.36 }}>
          {initials(name)}
        </Text>
      </AvatarFallback>
    </AvatarRoot>
  );
};
