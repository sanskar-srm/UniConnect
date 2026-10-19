import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '../theme';
import type { AvatarPreset } from '../types';

interface AvatarArtProps {
  preset: AvatarPreset;
  /** Diameter in pixels; the drawing scales with it. */
  size: number;
}

/**
 * The two built-in avatars offered instead of a profile photo (18 Oct 2026). They are drawn,
 * not bitmaps, so they stay sharp at every avatar size (24 px in a mutual-connections row up
 * to 96 px on the registration form) and follow the theme in light and dark.
 *
 * Both figures are identical apart from the hair, and both use theme colours only - no
 * blue-for-boys / pink-for-girls. The member picks one; it is never derived from their gender,
 * which the API keeps private to the account itself.
 *
 * Drawing order matters: the female hair sits *behind* the face so its outline frames the head
 * without a cut-out, while the male fringe is drawn *over* the forehead.
 */
export const AvatarArt: React.FC<AvatarArtProps> = ({ preset, size }) => {
  const { colors } = useTheme();
  const figure = colors.brand;
  // Not `primary`, which inverts to near-white in dark mode and reads as white hair; this one
  // is dark brown on the light theme and light brown on the dark one, and stays legible on the
  // avatar's `secondary` backdrop in both. Checked at 24 px through 96 px, light and dark.
  const hair = colors.subtleForeground;

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" pointerEvents="none">
      {preset === 'FEMALE' ? (
        <Path
          d="M 29 68 C 28 39 36 21 50 21 C 64 21 72 39 71 68 C 69 57 65 52 61 50 L 39 50 C 35 52 31 57 29 68 Z"
          fill={hair}
        />
      ) : null}
      <Circle cx={50} cy={40} r={17} fill={figure} />
      <Path d="M 50 56 C 70 56 85 74 86 100 L 14 100 C 15 74 30 56 50 56 Z" fill={figure} />
      {preset === 'MALE' ? <Path d="M 31 42 C 31 12 69 12 69 42 C 65 27 35 27 31 42 Z" fill={hair} /> : null}
    </Svg>
  );
};
