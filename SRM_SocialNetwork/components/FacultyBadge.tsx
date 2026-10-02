import { GraduationCap } from 'lucide-react-native';
import React from 'react';
import { Badge } from '@/components/ui/badge';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { isFaculty } from '../lib/format';
import { useTheme } from '../theme';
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
  const { colors } = useTheme();
  if (!isFaculty(role)) return null;
  const medium = size === 'md';

  return (
    <Badge
      accessibilityLabel="Faculty"
      className={cn(
        'bg-faculty ml-1.5 border-transparent',
        medium ? 'gap-1 px-2 py-0.5' : 'gap-0.5 px-1.5 py-px',
      )}
    >
      <GraduationCap size={medium ? 12 : 10} color={colors.onAccent} strokeWidth={2.4} />
      <Text className={cn('text-on-accent font-bold tracking-wide', medium ? 'text-[11.5px]' : 'text-[9.5px]')}>
        Faculty
      </Text>
    </Badge>
  );
};
