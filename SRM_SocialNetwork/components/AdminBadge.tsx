import { Crown } from 'lucide-react-native';
import React from 'react';
import { Badge } from '@/components/ui/badge';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useTheme } from '../theme';

interface AdminBadgeProps {
  /** From the server (`isAdmin` on the identity). Renders nothing unless true. */
  isAdmin: boolean | undefined;
  /** "sm" inline after a name in posts, comments and lists; "md" for profile headers. */
  size?: 'sm' | 'md';
}

/**
 * The golden Admin tag. Like FacultyBadge it has no "show" prop of its own: it renders only
 * when the server says the person is an admin (decided server-side from a hardcoded email).
 */
export function AdminBadge({ isAdmin, size = 'sm' }: AdminBadgeProps) {
  const { colors } = useTheme();
  if (!isAdmin) return null;
  const medium = size === 'md';

  return (
    <Badge
      accessibilityLabel="Admin"
      className={cn(
        'bg-admin-badge border-admin-border ml-1.5',
        medium ? 'gap-1 px-2 py-0.5' : 'gap-0.5 px-1.5 py-px',
      )}
    >
      <Crown size={medium ? 12 : 10} color={colors.adminBadgeInk} fill={colors.adminBadgeInk} strokeWidth={2.2} />
      <Text className={cn('text-admin-ink font-extrabold tracking-wide', medium ? 'text-[11.5px]' : 'text-[9.5px]')}>
        Admin
      </Text>
    </Badge>
  );
}
