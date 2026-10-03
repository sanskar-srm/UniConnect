import { useRouter } from 'expo-router';
import { Bell, ChevronRight, GraduationCap, Lock, LogOut, Moon, Shield, Smartphone, Sun } from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Avatar } from '../components/Avatar';
import { FacultyBadge } from '../components/FacultyBadge';
import { ScreenHeader } from '../components/ScreenHeader';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { useAuth } from '../context/AuthContext';
import { verificationLabel } from '../lib/format';
import { haptics } from '../lib/haptics';
import { useTheme, type ThemePreference } from '../theme';

function SectionTitle({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <Text className={cn('text-muted-foreground mb-2 mt-[18px] px-1 text-[11px] font-bold tracking-[0.8px]', className)}>
      {children}
    </Text>
  );
}

function IconTile({ children }: { children: React.ReactNode }) {
  return <View className="bg-secondary h-8 w-8 items-center justify-center rounded-[10px]">{children}</View>;
}

function ToggleRow({
  icon,
  label,
  description,
  value,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  description: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <Pressable
      className="min-h-[48px] flex-row items-center justify-between py-1.5"
      onPress={() => {
        haptics.selection();
        onChange(!value);
      }}
    >
      <View className="flex-1 flex-row items-center gap-3">
        <IconTile>{icon}</IconTile>
        <View className="flex-1">
          <Text className="text-secondary-foreground text-[13.5px] font-medium">{label}</Text>
          <Text className="text-muted-foreground mt-px text-[11px]">{description}</Text>
        </View>
      </View>
      <Switch checked={value} onCheckedChange={onChange} accessibilityLabel={label} />
    </Pressable>
  );
}

const APPEARANCE_OPTIONS: { value: ThemePreference; label: string; Icon: typeof Sun }[] = [
  { value: 'system', label: 'System', Icon: Smartphone },
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
];

/** Light / Dark / System, as one segmented control. */
function AppearancePicker() {
  const { colors, preference, setPreference } = useTheme();
  return (
    <View className="bg-secondary flex-row rounded-xl p-1" accessibilityRole="radiogroup" accessibilityLabel="Appearance">
      {APPEARANCE_OPTIONS.map(({ value, label, Icon }) => {
        const selected = preference === value;
        return (
          <Pressable
            key={value}
            className={cn(
              'min-h-[40px] flex-1 flex-row items-center justify-center gap-1.5 rounded-[10px] active:opacity-80',
              selected && 'bg-card',
            )}
            onPress={() => {
              haptics.selection();
              setPreference(value);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={`${label} appearance`}
          >
            <Icon size={15} color={selected ? colors.brand : colors.mutedForeground} />
            <Text
              className={cn('text-[13px] font-semibold', selected ? 'text-foreground' : 'text-muted-foreground')}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function SettingsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [pushEnabled, setPushEnabled] = useState(true);
  const [emailDigest, setEmailDigest] = useState(false);

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out of UniConnect?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => signOut(),
      },
    ]);
  };

  return (
    <SafeAreaView className="bg-background flex-1">
      <KeyboardAvoidingWrapper>
        {/* Header */}
        <ScreenHeader
          title="Settings"
          onBack={() => router.back()}
          titleClassName="text-secondary-foreground text-lg"
        />

        <ScrollView contentContainerClassName="p-4 pb-10" showsVerticalScrollIndicator={false}>
          {/* Account Profile Card */}
          <SectionTitle>ACADEMIC IDENTITY</SectionTitle>
          <Card className="gap-0 rounded-2xl p-3.5">
            <View className="flex-row items-center gap-3.5">
              <Avatar name={user?.fullName ?? ''} uri={user?.avatarUrl} size={48} role={user?.role} />
              <View className="flex-1">
                <View className="flex-row items-center">
                  <Text className="shrink text-[15px] font-bold">{user?.fullName}</Text>
                  <FacultyBadge role={user?.role} />
                </View>
                <Text className="text-muted-foreground mt-0.5 text-xs">{user?.email}</Text>
                <View className="mt-1.5 flex-row items-center gap-1">
                  <GraduationCap size={12} color={colors.brand} />
                  <Text className="text-brand text-[11px] font-semibold">
                    {user?.university.shortName ?? 'University'} • {user ? verificationLabel(user.verificationStatus) : ''}
                  </Text>
                </View>
              </View>
            </View>
          </Card>

          <SectionTitle>APPEARANCE</SectionTitle>
          <Card className="gap-0 rounded-2xl p-3.5">
            <AppearancePicker />
            <Text className="text-muted-foreground mt-2.5 px-1 text-[11px]">
              System follows your phone's light / dark setting.
            </Text>
          </Card>

          {/* Preferences Section */}
          <SectionTitle>NOTIFICATIONS</SectionTitle>
          <Card className="gap-0 rounded-2xl p-3.5">
            <ToggleRow
              icon={<Bell size={16} color={colors.secondaryForeground} />}
              label="Discussion Alerts"
              description="Replies on your posts & mentions"
              value={pushEnabled}
              onChange={setPushEnabled}
            />
            <Separator className="my-2.5" />
            <ToggleRow
              icon={<Shield size={16} color={colors.secondaryForeground} />}
              label="Campus Weekly Digest"
              description="Top trending research & announcements"
              value={emailDigest}
              onChange={setEmailDigest}
            />
          </Card>

          {/* Privacy & Security */}
          <SectionTitle>PRIVACY & SECURITY</SectionTitle>
          <Card className="gap-0 rounded-2xl p-3.5">
            <Pressable className="flex-row items-center justify-between py-1 active:opacity-70">
              <View className="flex-1 flex-row items-center gap-3">
                <IconTile>
                  <Lock size={16} color={colors.secondaryForeground} />
                </IconTile>
                <Text className="text-secondary-foreground text-[13.5px] font-medium">Campus Domain Verification</Text>
              </View>
              <ChevronRight size={18} color={colors.mutedForeground} />
            </Pressable>
          </Card>

          {/* Danger Zone / Sign Out */}
          <SectionTitle className="mt-6">SESSION</SectionTitle>
          <Button
            variant="destructive-outline"
            size="lg"
            onPress={handleSignOut}
            accessibilityLabel="Sign out of UniConnect"
            className="mt-1 h-[52px] rounded-2xl border-destructive/30 bg-destructive-soft"
          >
            <LogOut size={18} color={colors.destructive} />
            <Text className="text-[13.5px] font-bold text-destructive">Sign Out of UniConnect</Text>
          </Button>
        </ScrollView>
      </KeyboardAvoidingWrapper>
    </SafeAreaView>
  );
}
