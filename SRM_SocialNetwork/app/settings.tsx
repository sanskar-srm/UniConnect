import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import {
  Bell,
  ChevronRight,
  Database,
  FileText,
  GraduationCap,
  LogOut,
  Moon,
  Scale,
  Shield,
  Smartphone,
  Sun,
  Trash2,
} from 'lucide-react-native';
import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Avatar } from '../components/Avatar';
import { FacultyBadge } from '../components/FacultyBadge';
import { ScreenHeader } from '../components/ScreenHeader';
import { KeyboardAvoidingWrapper } from '../components/KeyboardAvoidingWrapper';
import { LEGAL_DOCUMENT_ORDER, LEGAL_DOCUMENTS, type LegalDocumentId } from '../content/legal';
import { useAuth } from '../context/AuthContext';
import { usePush } from '../context/PushContext';
import { api } from '../lib/api';
import { confirmAction } from '../lib/confirm';
import { verificationLabel } from '../lib/format';
import { haptics } from '../lib/haptics';
import type { PushPermission } from '../lib/push';
import { queryKeys } from '../lib/queryClient';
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

function LinkRow({
  icon,
  label,
  description,
  value,
  href,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  description?: string;
  /** Short status on the right, e.g. "On". */
  value?: string;
  href: Href;
  tone?: 'destructive';
}) {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <Pressable
      className="min-h-[48px] flex-row items-center justify-between py-1.5 active:opacity-70"
      onPress={() => {
        haptics.selection();
        router.push(href);
      }}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
    >
      <View className="flex-1 flex-row items-center gap-3">
        <IconTile>{icon}</IconTile>
        <View className="flex-1">
          <Text
            className={cn('text-[13.5px] font-medium', tone === 'destructive' ? 'text-destructive' : 'text-secondary-foreground')}
          >
            {label}
          </Text>
          {description ? <Text className="text-muted-foreground mt-px text-[11px]">{description}</Text> : null}
        </View>
      </View>
      {value ? <Text className="text-muted-foreground mr-1 text-[12px] font-semibold">{value}</Text> : null}
      <ChevronRight size={18} color={colors.mutedForeground} />
    </Pressable>
  );
}

const PERMISSION_LABEL: Record<PushPermission, string> = {
  granted: 'On',
  undetermined: 'Off',
  denied: 'Off',
  blocked: 'Off',
  unsupported: 'Unavailable',
};

const LEGAL_ICON: Record<LegalDocumentId, typeof FileText> = {
  privacy: Shield,
  terms: FileText,
  data: Database,
  'legal-notice': Scale,
};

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
  const { permission } = usePush();
  const deletion = useQuery({ queryKey: queryKeys.deletionRequest, queryFn: () => api.getDeletionRequest() });
  const deletionPending = deletion.data?.status === 'PENDING' || deletion.data?.status === 'APPROVED';

  const handleSignOut = () => {
    confirmAction(
      {
        title: 'Sign Out',
        message: 'Are you sure you want to sign out of UniConnect?',
        confirmLabel: 'Sign Out',
        destructive: true,
      },
      () => void signOut(),
    );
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

          <SectionTitle>NOTIFICATIONS</SectionTitle>
          <Card className="gap-0 rounded-2xl p-3.5">
            <LinkRow
              icon={<Bell size={16} color={colors.secondaryForeground} />}
              label="Push notifications"
              description="Messages, announcements, connections and more"
              value={PERMISSION_LABEL[permission]}
              href="/notification-settings"
            />
          </Card>

          <SectionTitle>LEGAL & PRIVACY</SectionTitle>
          <Card className="gap-0 rounded-2xl p-3.5">
            {LEGAL_DOCUMENT_ORDER.map((id, index) => {
              const Icon = LEGAL_ICON[id];
              return (
                <View key={id}>
                  {index > 0 ? <Separator className="my-1.5" /> : null}
                  <LinkRow
                    icon={<Icon size={16} color={colors.secondaryForeground} />}
                    label={LEGAL_DOCUMENTS[id].title}
                    href={{ pathname: '/legal/[doc]', params: { doc: id } }}
                  />
                </View>
              );
            })}
          </Card>

          <SectionTitle>ACCOUNT</SectionTitle>
          <Card className="gap-0 rounded-2xl p-3.5">
            <LinkRow
              icon={<Trash2 size={16} color={colors.destructive} />}
              label="Delete my account"
              description={deletionPending ? 'Deletion requested - tap to view or cancel' : 'Request permanent deletion of your account'}
              value={deletionPending ? 'Pending' : undefined}
              href="/delete-account"
              tone="destructive"
            />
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
