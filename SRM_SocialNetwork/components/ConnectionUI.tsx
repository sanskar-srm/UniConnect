import { useRouter } from 'expo-router';
import { Check, Clock, UserCheck, UserPlus, UsersRound, X } from 'lucide-react-native';
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useAnswerConnection, useConnect, useDeleteConnection, useMutualConnections } from '../hooks/useConnections';
import { ApiError } from '../lib/api';
import { confirmAction } from '../lib/confirm';
import { connectionCountLabel, firstName } from '../lib/format';
import { toast } from '../lib/toast';
import type { ConnectionCount, ConnectionState, UserCard } from '../types';
import { Avatar } from './Avatar';
import { UserRowsSkeleton } from './ListSkeletons';
import { UserResultRow } from './UserResultRow';
import { useTheme } from '../theme';

/** Shared look for the two profile actions (Connect, Message), side by side. */
export const PROFILE_ACTION = 'h-11 flex-1 rounded-2xl';

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

/**
 * The Connect half of a profile's actions. Every state comes from the server:
 *   none        Connect
 *   outgoing    Request sent   (tap to cancel)
 *   incoming    Accept         (Reject sits under the actions, see IncomingConnectionNote)
 *   connected   Connected      (tap to remove)
 *   unavailable Connect, disabled - deliberately neutral after a declined request
 */
export function ConnectButton({
  user,
  state,
  canConnect,
}: {
  user: Pick<UserCard, 'id' | 'fullName'>;
  state: ConnectionState;
  canConnect: boolean;
}) {
  const { colors } = useTheme();
  const connect = useConnect();
  const answer = useAnswerConnection();
  const remove = useDeleteConnection();
  const name = firstName(user.fullName);
  const busy = connect.isPending || answer.isPending || remove.isPending;

  const failed = (fallback: string) => (error: unknown) => toast.error(errorMessage(error, fallback));

  if (state.status === 'self') return null;

  // Keyed by state: switching a mounted Button between variants changes its class set, which
  // css-interop handles by remounting anyway - doing it on purpose keeps it predictable.
  switch (state.status) {
    case 'connected':
      return (
        <Button
          key="connected"
          variant="secondary"
          className={cn(PROFILE_ACTION, 'border-border border')}
          loading={remove.isPending}
          disabled={busy}
          onPress={() =>
            confirmAction(
              {
                title: `Remove ${name} from your connections?`,
                message: 'You can connect again later. They are not notified.',
                confirmLabel: 'Remove',
                destructive: true,
              },
              () =>
                remove.mutate(
                  { connectionId: state.connectionId, userId: user.id },
                  { onError: failed('Could not remove the connection.') },
                ),
            )
          }
          accessibilityLabel={`Connected with ${name}. Tap to remove`}
        >
          <UserCheck size={16} color={colors.brand} />
          <Text className="text-brand font-bold">Connected</Text>
        </Button>
      );

    case 'outgoing':
      return (
        <Button
          key="outgoing"
          variant="secondary"
          className={cn(PROFILE_ACTION, 'border-border border')}
          loading={remove.isPending}
          disabled={busy}
          onPress={() =>
            confirmAction(
              { title: 'Cancel your request?', message: `${name} will no longer see it.`, confirmLabel: 'Cancel request' },
              () =>
                remove.mutate(
                  { connectionId: state.connectionId, userId: user.id },
                  { onError: failed('Could not cancel the request.') },
                ),
            )
          }
          accessibilityLabel="Request sent. Tap to cancel"
        >
          <Clock size={16} color={colors.subtleForeground} />
          <Text className="text-subtle font-bold">Request sent</Text>
        </Button>
      );

    case 'incoming':
      return (
        <Button
          key="incoming"
          variant="brand"
          className={PROFILE_ACTION}
          loading={answer.isPending && answer.variables?.accept === true}
          disabled={busy}
          onPress={() =>
            answer.mutate(
              { connectionId: state.connectionId, accept: true, userId: user.id },
              {
                onSuccess: () => toast.success(`You and ${name} are now connected`),
                onError: failed('Could not accept the request.'),
              },
            )
          }
          accessibilityLabel={`Accept ${name}'s connection request`}
        >
          <Check size={16} color={colors.onAccent} />
          <Text className="text-on-accent font-bold">Accept</Text>
        </Button>
      );

    case 'unavailable':
      return (
        <Button
          key="unavailable"
          variant="secondary"
          className={cn(PROFILE_ACTION, 'border-border border')}
          disabled
          accessibilityLabel="Connect is not available right now"
        >
          <UserPlus size={16} color={colors.mutedForeground} />
          <Text className="text-muted-foreground font-bold">Connect</Text>
        </Button>
      );

    default:
      return (
        <Button
          key="none"
          variant="brand"
          className={PROFILE_ACTION}
          loading={connect.isPending}
          disabled={busy || !canConnect}
          onPress={() =>
            connect.mutate(user.id, {
              onSuccess: (result) =>
                result.outcome === 'connected'
                  ? toast.success(`You and ${name} are now connected`)
                  : toast.success('Request sent', `${name} will see it in their Activity.`),
              onError: failed('Could not send the request.'),
            })
          }
          accessibilityLabel={`Connect with ${name}`}
        >
          <UserPlus size={16} color={colors.onAccent} />
          <Text className="text-on-accent font-bold">Connect</Text>
        </Button>
      );
  }
}

/**
 * The line under the actions for states that need words: an incoming request (with Reject),
 * or the neutral "not available right now" - which never says the request was declined.
 */
export function ConnectionNote({
  user,
  state,
  canConnect,
}: {
  user: Pick<UserCard, 'id' | 'fullName'>;
  state: ConnectionState;
  canConnect: boolean;
}) {
  const { colors } = useTheme();
  const answer = useAnswerConnection();
  const name = firstName(user.fullName);

  if (state.status === 'incoming') {
    return (
      <View className="mb-4 flex-row items-center justify-between rounded-2xl border border-border bg-card px-3.5 py-2.5">
        <Text className="flex-1 text-[12.5px] text-subtle">{name} wants to connect with you.</Text>
        <Button
          variant="ghost"
          size="sm"
          loading={answer.isPending}
          onPress={() =>
            answer.mutate(
              { connectionId: state.connectionId, accept: false, userId: user.id },
              { onError: (error) => toast.error(errorMessage(error, 'Could not reject the request.')) },
            )
          }
          accessibilityLabel={`Reject ${name}'s connection request`}
        >
          <X size={14} color={colors.subtleForeground} />
          <Text className="text-[12.5px] font-bold text-subtle">Reject</Text>
        </Button>
      </View>
    );
  }
  if (state.status === 'unavailable') {
    return (
      <Text className="text-muted-foreground -mt-2 mb-4 text-center text-[11.5px]">
        Connecting with {name} is not available right now. Try again in a few days.
      </Text>
    );
  }
  if (state.status === 'none' && !canConnect) {
    return (
      <Text className="text-muted-foreground -mt-2 mb-4 text-center text-[11.5px]">
        Available to verified university members only.
      </Text>
    );
  }
  return null;
}

/**
 * "68 Connections" and, on someone else's profile, the mutual connections: a few avatars and
 * names that open the full mutual list. Never the member's own list - the server does not
 * send it.
 */
export function ConnectionStats({
  count,
  mutual,
  userId,
}: {
  count: ConnectionCount;
  mutual?: { count: number; preview: UserCard[] } | undefined;
  /** The profile's owner; mutuals are only shown for someone else's profile. */
  userId?: string | undefined;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const hasMutual = !!mutual && mutual.count > 0;
  const names = mutual?.preview.map((person) => firstName(person.fullName)) ?? [];
  const others = (mutual?.count ?? 0) - names.slice(0, 2).length;

  return (
    <View className="mt-3">
      <View className="flex-row items-center gap-1.5" accessibilityRole="text">
        <UsersRound size={14} color={colors.brand} />
        <Text className="text-[13px] font-bold">{connectionCountLabel(count)}</Text>
      </View>

      {hasMutual && userId ? (
        <>
          <PressableScale
            onPress={() => setOpen(true)}
            scaleTo={0.98}
            className="mt-2 flex-row items-center"
            accessibilityRole="button"
            accessibilityLabel={`${mutual.count} mutual ${mutual.count === 1 ? 'connection' : 'connections'}. Show them`}
          >
            <View className="flex-row">
              {mutual.preview.map((person, index) => (
                <View key={person.id} className={cn('border-card rounded-full border-2', index > 0 && '-ml-2')}>
                  <Avatar
                    name={person.fullName}
                    uri={person.avatarUrl}
                    preset={person.avatarPreset}
                    size={24}
                    role={person.role}
                  />
                </View>
              ))}
            </View>
            <Text className="ml-2 flex-1 text-[12px] text-subtle" numberOfLines={2}>
              Mutual: <Text className="text-[12px] font-semibold">{names.slice(0, 2).join(', ')}</Text>
              {others > 0 ? ` and ${others} ${others === 1 ? 'other' : 'others'}` : ''}
            </Text>
          </PressableScale>
          <MutualConnectionsSheet userId={userId} visible={open} onClose={() => setOpen(false)} />
        </>
      ) : null}
    </View>
  );
}

function MutualConnectionsSheet({ userId, visible, onClose }: { userId: string; visible: boolean; onClose: () => void }) {
  const router = useRouter();
  const mutual = useMutualConnections(userId, visible);
  const [next, setNext] = useState<string | null>(null);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onClosed={() => {
        // Navigate once the sheet has slid away (see Sheet's onClosed).
        if (next) router.push({ pathname: '/user/[id]', params: { id: next } });
        setNext(null);
      }}
      accessibilityLabel="Mutual connections"
    >
      <Text accessibilityRole="header" className="mb-3 text-lg font-bold tracking-tight">
        Mutual connections{mutual.data ? ` (${mutual.data.count})` : ''}
      </Text>
      {mutual.isLoading ? (
        <UserRowsSkeleton count={3} label="Loading mutual connections" />
      ) : mutual.isError ? (
        <Text className="text-destructive text-[12.5px]">Could not load mutual connections.</Text>
      ) : (
        <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
          {(mutual.data?.users ?? []).map((person) => (
            <UserResultRow
              key={person.id}
              user={person}
              onPress={() => {
                setNext(person.id);
                onClose();
              }}
            />
          ))}
        </ScrollView>
      )}
    </Sheet>
  );
}
