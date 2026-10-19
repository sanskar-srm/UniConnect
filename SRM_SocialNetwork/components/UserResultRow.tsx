import { BadgeCheck, ChevronRight } from 'lucide-react-native';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { designationLabel, displayName, isVerified, roleLabel } from '../lib/format';
import type { UserCard } from '../types';
import { Avatar } from './Avatar';
import { AdminBadge } from './AdminBadge';
import { FacultyBadge } from './FacultyBadge';
import { useTheme } from '../theme';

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
  const { colors } = useTheme();
  const affiliation = [user.department?.shortName, user.university.shortName ?? user.university.name]
    .filter(Boolean)
    .join(' • ');

  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.985}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={`Open ${user.fullName}`}
      className={cn(
        'bg-card border-border active:bg-secondary/60 mb-2.5 flex-row items-center rounded-2xl border p-3 shadow-sm shadow-black/5',
        disabled && 'opacity-50',
      )}
    >
      <Avatar
        name={user.fullName}
        uri={user.avatarUrl}
        preset={user.avatarPreset}
        size={44}
        role={user.role}
        admin={user.isAdmin}
      />

      <View className="ml-3 mr-2 flex-1">
        <View className="flex-row items-center gap-1">
          <Text className="shrink text-sm font-bold" numberOfLines={1}>
            {displayName(user)}
          </Text>
          {isVerified(user.verificationStatus) && (
            <BadgeCheck size={14} color={colors.brand} fill={colors.brand} />
          )}
          <FacultyBadge role={user.role} />
          <AdminBadge isAdmin={user.isAdmin} />
        </View>
        <Text className="text-muted-foreground mt-0.5 text-[11.5px]" numberOfLines={1}>
          <Text className="text-brand text-[9.5px] font-bold tracking-wide">
            {roleLabel(user.role).toUpperCase()}
          </Text>
          {affiliation ? ` • ${affiliation}` : ''}
          {user.branch ? ` • ${user.branch.name}` : ''}
          {user.designation ? ` • ${designationLabel(user.designation)}` : ''}
        </Text>
      </View>

      {busy ? (
        <ActivityIndicator size="small" color={colors.brand} />
      ) : (
        (accessory ?? <ChevronRight size={18} color={colors.mutedForeground} />)
      )}
    </PressableScale>
  );
};
