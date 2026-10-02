import { BadgeCheck } from 'lucide-react-native';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Badge } from '@/components/ui/badge';
import { Text } from '@/components/ui/text';
import { COLORS } from '../constants/theme';
import { designationLabel, displayName, isVerified, roleLabel, timeAgo } from '../lib/format';
import type { PostAuthor } from '../types';
import { Avatar } from './Avatar';
import { FacultyBadge } from './FacultyBadge';

interface AuthorHeaderProps {
  author: PostAuthor;
  createdAt: string;
  badgeLabel?: string;
  badgeColor?: string;
  onPress?: () => void;
}

export const AuthorHeader: React.FC<AuthorHeaderProps> = ({
  author,
  createdAt,
  badgeLabel,
  badgeColor = COLORS.accentOrange,
  onPress,
}) => {
  const verified = isVerified(author.verificationStatus);

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      className="mb-2.5 flex-row items-center active:opacity-70"
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? `Open ${displayName(author)}'s profile` : undefined}
    >
      <View className="relative mr-2.5">
        <Avatar name={author.fullName} uri={author.avatarUrl} size={44} role={author.role} />
        {verified && (
          <View className="absolute -bottom-0.5 -right-0.5 rounded-full bg-white">
            <BadgeCheck size={14} color="#FFFFFF" fill={COLORS.accentOrange} />
          </View>
        )}
      </View>

      <View className="flex-1">
        <View className="flex-row items-center justify-between">
          <View className="shrink flex-row items-center">
            <Text className="shrink text-[15px] font-bold" numberOfLines={1}>
              {displayName(author)}
            </Text>
            <FacultyBadge role={author.role} />
          </View>
          {badgeLabel && (
            <Badge
              className="ml-1.5 px-2 py-0.5"
              style={{ backgroundColor: `${badgeColor}20`, borderColor: `${badgeColor}50` }}
            >
              <Text className="text-[10px] font-bold" style={{ color: badgeColor }}>
                {badgeLabel}
              </Text>
            </Badge>
          )}
        </View>

        <Text className="mt-px text-xs text-[#5E4B40]" numberOfLines={1}>
          {author.department?.shortName ?? 'No department'} •{' '}
          <Text className="text-brand text-[10px] font-semibold">
            {(author.designation ? designationLabel(author.designation) : roleLabel(author.role)).toUpperCase()}
          </Text>
        </Text>

        <Text className="text-muted-foreground mt-px text-[11px]">{timeAgo(createdAt)}</Text>
      </View>
    </Pressable>
  );
};
