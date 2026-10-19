import { BadgeCheck, UserCheck } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';
import { Badge } from '@/components/ui/badge';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { designationLabel, displayName, isVerified, roleLabel, timeAgo } from '../lib/format';
import type { PostAuthor } from '../types';
import { Avatar } from './Avatar';
import { AdminBadge } from './AdminBadge';
import { FacultyBadge } from './FacultyBadge';
import { useTheme } from '../theme';

interface AuthorHeaderProps {
  author: PostAuthor;
  createdAt: string;
  badgeLabel?: string;
  badgeColor?: string;
  /** The author is one of the viewer's connections: a small user-with-tick next to the name. */
  isConnection?: boolean;
  onPress?: () => void;
}

export const AuthorHeader: React.FC<AuthorHeaderProps> = ({
  author,
  createdAt,
  badgeLabel,
  badgeColor,
  isConnection = false,
  onPress,
}) => {
  const { colors, isDark } = useTheme();
  const verified = isVerified(author.verificationStatus);
  const tint = badgeColor ?? colors.brand;

  return (
    <PressableScale
      onPress={onPress}
      disabled={!onPress}
      scaleTo={0.98}
      className="mb-3 flex-row items-center"
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? `Open ${displayName(author)}'s profile` : undefined}
    >
      <View className="relative mr-2.5">
        <Avatar
          name={author.fullName}
          uri={author.avatarUrl}
          preset={author.avatarPreset}
          size={44}
          role={author.role}
          admin={author.isAdmin}
        />
        {verified && (
          <View className="bg-card absolute -bottom-0.5 -right-0.5 rounded-full">
            <BadgeCheck size={14} color={colors.card} fill={colors.brand} />
          </View>
        )}
      </View>

      <View className="flex-1">
        <View className="flex-row items-center justify-between">
          <View className="shrink flex-row items-center">
            <Text className="shrink text-[15px] font-bold tracking-tight" numberOfLines={1}>
              {displayName(author)}
            </Text>
            {isConnection ? (
              <View
                className="ml-1"
                accessible
                accessibilityRole="image"
                accessibilityLabel="Your connection"
              >
                <UserCheck size={14} color={colors.brand} strokeWidth={2.4} />
              </View>
            ) : null}
            <FacultyBadge role={author.role} />
            <AdminBadge isAdmin={author.isAdmin} />
          </View>
          {badgeLabel && (
            <Badge
              className="ml-1.5 px-2 py-0.5"
              style={{ backgroundColor: `${tint}${isDark ? '33' : '1A'}`, borderColor: `${tint}${isDark ? '66' : '40'}` }}
            >
              {/* Category colours are tuned for light surfaces; on dark ones the label uses ink. */}
              <Text className="text-[10px] font-bold" style={{ color: isDark ? colors.subtleForeground : tint }}>
                {badgeLabel}
              </Text>
            </Badge>
          )}
        </View>

        <Text className="text-subtle mt-px text-xs" numberOfLines={1}>
          {author.department?.shortName ?? 'No department'} •{' '}
          <Text className="text-brand text-[10px] font-semibold">
            {(author.designation ? designationLabel(author.designation) : roleLabel(author.role)).toUpperCase()}
          </Text>
        </Text>

        <Text className="text-muted-foreground mt-px text-[11px]">{timeAgo(createdAt)}</Text>
      </View>
    </PressableScale>
  );
};
