import { BadgeCheck, ChevronRight } from 'lucide-react-native';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';
import { designationLabel, displayName, isVerified, roleLabel } from '../lib/format';
import type { UserCard } from '../types';
import { Avatar } from './Avatar';
import { FacultyBadge } from './FacultyBadge';

interface UserResultRowProps {
  user: UserCard;
  onPress: () => void;
  /** Replaces the chevron, e.g. a selection checkbox. */
  accessory?: React.ReactNode;
  busy?: boolean;
  disabled?: boolean;
}

/** One person in a search result or picker: identity plus where they study. */
export const UserResultRow: React.FC<UserResultRowProps> = ({ user, onPress, accessory, busy, disabled }) => {
  const affiliation = [user.department?.shortName, user.university.shortName ?? user.university.name]
    .filter(Boolean)
    .join(' • ');

  return (
    <TouchableOpacity
      style={[styles.row, disabled && styles.rowDisabled]}
      onPress={onPress}
      activeOpacity={0.85}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={`Open ${user.fullName}`}
    >
      <Avatar name={user.fullName} uri={user.avatarUrl} size={44} role={user.role} />

      <View style={styles.details}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {displayName(user)}
          </Text>
          {isVerified(user.verificationStatus) && (
            <BadgeCheck size={14} color={COLORS.accentOrange} fill={COLORS.accentOrange} />
          )}
          <FacultyBadge role={user.role} />
        </View>
        <Text style={styles.meta} numberOfLines={1}>
          <Text style={styles.role}>{roleLabel(user.role).toUpperCase()}</Text>
          {affiliation ? ` • ${affiliation}` : ''}
          {user.branch ? ` • ${user.branch.name}` : ''}
          {user.designation ? ` • ${designationLabel(user.designation)}` : ''}
          {user.graduationYear ? ` • ${user.graduationYear}` : ''}
        </Text>
      </View>

      {busy ? (
        <ActivityIndicator size="small" color={COLORS.accentOrange} />
      ) : (
        (accessory ?? <ChevronRight size={18} color={COLORS.mutedText} />)
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    padding: 12,
    marginBottom: 10,
  },
  rowDisabled: { opacity: 0.5 },
  details: { flex: 1, marginLeft: 12, marginRight: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: {
    fontSize: 14,
    fontWeight: FONTS.bold as any,
    color: COLORS.darkText,
    flexShrink: 1,
  },
  meta: { fontSize: 11.5, color: COLORS.mutedText, marginTop: 2 },
  role: { fontSize: 9.5, fontWeight: FONTS.bold as any, color: COLORS.accentOrange, letterSpacing: 0.4 },
});
