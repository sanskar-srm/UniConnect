import { BadgeCheck } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';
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
    <TouchableOpacity
      activeOpacity={onPress ? 0.7 : 1}
      onPress={onPress}
      disabled={!onPress}
      style={styles.container}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? `Open ${displayName(author)}'s profile` : undefined}
    >
      <View style={styles.avatarWrapper}>
        <Avatar name={author.fullName} uri={author.avatarUrl} size={44} role={author.role} />
        {verified && (
          <View style={styles.verifiedBadgeContainer}>
            <BadgeCheck size={14} color="#FFFFFF" fill={COLORS.accentOrange} />
          </View>
        )}
      </View>

      <View style={styles.infoContainer}>
        <View style={styles.nameRow}>
          <View style={styles.nameGroup}>
            <Text style={styles.nameText} numberOfLines={1}>
              {displayName(author)}
            </Text>
            <FacultyBadge role={author.role} />
          </View>
          {badgeLabel && (
            <View
              style={[
                styles.badgePill,
                { backgroundColor: `${badgeColor}20`, borderColor: `${badgeColor}50` },
              ]}
            >
              <Text style={[styles.badgeText, { color: badgeColor }]}>{badgeLabel}</Text>
            </View>
          )}
        </View>

        <Text style={styles.deptText} numberOfLines={1}>
          {author.department?.shortName ?? 'No department'} •{' '}
          <Text style={styles.roleText}>
            {(author.designation ? designationLabel(author.designation) : roleLabel(author.role)).toUpperCase()}
          </Text>
        </Text>

        <Text style={styles.timeText}>{timeAgo(createdAt)}</Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  avatarWrapper: { position: 'relative', marginRight: 10 },
  verifiedBadgeContainer: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
  },
  infoContainer: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nameGroup: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  nameText: {
    fontSize: 15,
    fontWeight: FONTS.bold as any,
    color: COLORS.darkText,
    flexShrink: 1,
  },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
    marginLeft: 6,
  },
  badgeText: { fontSize: 10, fontWeight: FONTS.bold as any },
  deptText: { fontSize: 12, color: COLORS.secondaryText, marginTop: 1 },
  roleText: {
    color: COLORS.accentOrange,
    fontWeight: FONTS.semibold as any,
    fontSize: 10,
  },
  timeText: { fontSize: 11, color: COLORS.mutedText, marginTop: 1 },
});
