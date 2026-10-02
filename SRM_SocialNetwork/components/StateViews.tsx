import { CloudOff, Inbox, RefreshCw, ShieldAlert } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { COLORS } from '../constants/theme';
import { ApiError } from '../lib/api';

/** Soft round tile behind a state icon. */
function IconTile({ children }: { children: React.ReactNode }) {
  return (
    <View className="bg-secondary border-border h-16 w-16 items-center justify-center rounded-full border">
      {children}
    </View>
  );
}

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
  return (
    <View className="items-center justify-center px-6 py-11">
      <IconTile>{icon ?? <Inbox size={28} color={COLORS.mutedText} />}</IconTile>
      <Text className="mt-3.5 text-center text-[15px] font-bold">{title}</Text>
      {subtitle ? (
        <Text className="text-muted-foreground mt-1 max-w-72 text-center text-[12.5px] leading-[18px]">
          {subtitle}
        </Text>
      ) : null}
      {action ? <View className="mt-4">{action}</View> : null}
    </View>
  );
}

/** Network failures are the single most common thing to hit in local dev, so they get
 *  a message that says exactly what to check instead of a generic "error". */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const apiError = error instanceof ApiError ? error : null;
  const offline = apiError?.isNetworkError ?? false;

  return (
    <View className="items-center justify-center px-6 py-11">
      <IconTile>
        {offline ? (
          <CloudOff size={28} color={COLORS.mutedText} />
        ) : (
          <ShieldAlert size={28} color={COLORS.mutedText} />
        )}
      </IconTile>

      <Text className="mt-3.5 text-center text-[15px] font-bold">
        {offline ? 'Cannot reach the server' : 'Something broke'}
      </Text>
      <Text className="text-muted-foreground mt-1 max-w-72 text-center text-[12.5px] leading-[18px]">
        {apiError?.message ?? (error instanceof Error ? error.message : 'Unknown error')}
      </Text>

      {onRetry && (
        <Button size="sm" onPress={onRetry} className="mt-4">
          <RefreshCw size={14} color={COLORS.whiteText} />
          <Text>Try again</Text>
        </Button>
      )}
    </View>
  );
}
