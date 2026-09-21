import { CloudOff, Inbox, RefreshCw, ShieldAlert } from 'lucide-react-native';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';
import { ApiError } from '../lib/api';

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <View style={styles.container}>
      <ActivityIndicator color={COLORS.accentOrange} />
      <Text style={styles.subtitle}>{label}</Text>
    </View>
  );
}

export function EmptyState({
  title,
  subtitle,
  icon,
}: {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
}) {
  return (
    <View style={styles.container}>
      {icon ?? <Inbox size={30} color={COLORS.mutedText} />}
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

/** Network failures are the single most common thing to hit in local dev, so they get
 *  a message that says exactly what to check instead of a generic "error". */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const apiError = error instanceof ApiError ? error : null;
  const offline = apiError?.isNetworkError ?? false;

  return (
    <View style={styles.container}>
      {offline ? (
        <CloudOff size={30} color={COLORS.mutedText} />
      ) : (
        <ShieldAlert size={30} color={COLORS.mutedText} />
      )}

      <Text style={styles.title}>{offline ? 'Cannot reach the server' : 'Something broke'}</Text>
      <Text style={styles.subtitle}>
        {apiError?.message ?? (error instanceof Error ? error.message : 'Unknown error')}
      </Text>

      {onRetry && (
        <TouchableOpacity style={styles.retryBtn} onPress={onRetry} activeOpacity={0.85}>
          <RefreshCw size={14} color={COLORS.whiteText} />
          <Text style={styles.retryText}>Try again</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', paddingVertical: 44, paddingHorizontal: 24 },
  title: {
    fontSize: 15,
    fontWeight: FONTS.bold as any,
    color: COLORS.darkText,
    marginTop: 12,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12.5,
    color: COLORS.mutedText,
    marginTop: 5,
    textAlign: 'center',
    lineHeight: 18,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primaryBrown,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    marginTop: 16,
  },
  retryText: {
    color: COLORS.whiteText,
    fontWeight: FONTS.bold as any,
    fontSize: 12.5,
    marginLeft: 6,
  },
});
