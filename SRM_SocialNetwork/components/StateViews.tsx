import { CloudOff, Inbox, RefreshCw, ShieldAlert } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ApiError } from '../lib/api';
import { useTheme } from '../theme';

/** Soft round tile behind a state icon, with a faint outer halo. */
function IconTile({ children }: { children: React.ReactNode }) {
  return (
    <View className="bg-secondary/60 h-24 w-24 items-center justify-center rounded-full">
      <View className="bg-card border-border h-16 w-16 items-center justify-center rounded-full border">
        {children}
      </View>
    </View>
  );
}

/**
 * States fade in, so a fast response never flashes them; reduce motion skips the fade.
 * Layout classes sit on an inner View: Reanimated's Animated.View does not take className.
 */
const ENTER = FadeIn.duration(220);

export function EmptyState({
  title,
  subtitle,
  icon,
  action,
}: {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  /** Optional call to action under the text, e.g. a Button. */
  action?: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Animated.View entering={ENTER}>
      <View className="items-center justify-center px-8 py-12">
        <IconTile>{icon ?? <Inbox size={28} color={colors.mutedForeground} />}</IconTile>
        <Text className="mt-4 text-center text-[16px] font-bold tracking-tight">{title}</Text>
        {subtitle ? (
          <Text className="text-muted-foreground mt-1.5 max-w-72 text-center text-[13px] leading-[19px]">
            {subtitle}
          </Text>
        ) : null}
        {action ? <View className="mt-5 items-center">{action}</View> : null}
      </View>
    </Animated.View>
  );
}

/** Network failures are the single most common thing to hit in local dev, so they get
 *  a message that says exactly what to check instead of a generic "error". */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { colors } = useTheme();
  const apiError = error instanceof ApiError ? error : null;
  const offline = apiError?.isNetworkError ?? false;

  return (
    <Animated.View entering={ENTER}>
      <View className="items-center justify-center px-8 py-12">
        <IconTile>
          {offline ? (
            <CloudOff size={28} color={colors.mutedForeground} />
          ) : (
            <ShieldAlert size={28} color={colors.mutedForeground} />
          )}
        </IconTile>

        <Text className="mt-4 text-center text-[16px] font-bold tracking-tight">
          {offline ? 'Cannot reach the server' : 'Something broke'}
        </Text>
        <Text className="text-muted-foreground mt-1.5 max-w-72 text-center text-[13px] leading-[19px]">
          {apiError?.message ?? (error instanceof Error ? error.message : 'Unknown error')}
        </Text>

        {onRetry && (
          <Button size="sm" onPress={onRetry} className="mt-5 rounded-full px-4">
            <RefreshCw size={14} color={colors.primaryForeground} />
            <Text>Try again</Text>
          </Button>
        )}
      </View>
    </Animated.View>
  );
}
