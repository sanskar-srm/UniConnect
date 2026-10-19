import { useRouter } from 'expo-router';
import {
  CalendarClock,
  Check,
  Laptop,
  Lock,
  MapPin,
  MessageCircle,
  Target,
  Timer,
  UserPlus,
  Users,
  VenetianMask,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useClosePost, useParticipation, useWithdrawJoinRequest } from '../hooks/useFeed';
import { ApiError } from '../lib/api';
import {
  ASPECT_RATIO,
  clockTime,
  cloudinaryImageUrl,
  formatEventTime,
  meetupCategoryLabel,
  teamPurposeLabel,
  timeAgo,
} from '../lib/format';
import type { Participation, Post } from '../types';
import { Avatar } from './Avatar';
import { useTheme } from '../theme';

// ------------------------------------------------------------------------ photo

/**
 * The photo box is sized from the stored aspect ratio before the image loads, so the feed
 * never jumps. The URL asks Cloudinary for f_auto,q_auto at the width actually on screen.
 */
export function ImageBlock({ post }: { post: Post }) {
  const [width, setWidth] = useState(0);
  const [failed, setFailed] = useState(false);
  const image = post.image;
  if (!image) return null;

  const caption = post.content.trim();
  return (
    <View
      className="bg-skeleton mb-1.5 mt-1 w-full items-center justify-center overflow-hidden rounded-xl"
      style={{ aspectRatio: ASPECT_RATIO[image.aspect] }}
      onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}
    >
      {width > 0 && !failed ? (
        <Image
          source={{ uri: cloudinaryImageUrl(image.url, width * 2) }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={220}
          cachePolicy="memory-disk"
          recyclingKey={image.url}
          onError={() => setFailed(true)}
          accessible
          accessibilityRole="image"
          accessibilityLabel={caption ? `Photo: ${caption}` : 'Photo'}
        />
      ) : null}
      {failed ? <Text className="text-muted-foreground text-xs">This photo could not be loaded</Text> : null}
    </View>
  );
}

// -------------------------------------------------------------------- confession

/** Replaces the author header on a confession. There is no author in the payload to show. */
export function AnonymousHeader({ post }: { post: Post }) {
  const { colors } = useTheme();
  return (
    <View className="mb-2.5 flex-row items-center">
      <View className="mr-2.5 h-11 w-11 items-center justify-center rounded-full bg-confession-soft">
        <VenetianMask size={22} color={colors.confession} />
      </View>
      <View className="flex-1">
        <Text className="text-sm font-bold">
          Anonymous
          {post.viewer.isAuthor ? <Text className="text-muted-foreground text-xs font-normal"> (you)</Text> : null}
        </Text>
        <Text className="mt-0.5 text-[11.5px] text-confession">Confession • {timeAgo(post.createdAt)}</Text>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- participants

function ParticipantRow({ participation, noun }: { participation: Participation; noun: string }) {
  if (participation.count === 0) return null;
  return (
    <View className="mt-2.5 flex-row items-center" accessibilityLabel={`${participation.count} ${noun}`}>
      <View className="flex-row">
        {participation.preview.map((person, index) => (
          <View key={person.id} className={cn('border-card rounded-full border-2', index > 0 && '-ml-2.5')}>
            <Avatar name={person.fullName} uri={person.avatarUrl} preset={person.avatarPreset} size={26} role={person.role} />
          </View>
        ))}
      </View>
      <Text className="ml-2 flex-1 text-xs text-subtle">
        {participation.preview[0]?.fullName.split(' ')[0]}
        {participation.count > 1 ? ` and ${participation.count - 1} more` : ''} {noun}
      </Text>
    </View>
  );
}

function errorText(error: unknown): string | null {
  if (!error) return null;
  return error instanceof ApiError ? error.message : 'Something went wrong. Try again.';
}

function InfoLine({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <View className="mt-1 flex-row items-center gap-1.5">
      {icon}
      <Text className="flex-1 text-[12.5px] text-subtle" numberOfLines={2}>
        {text}
      </Text>
    </View>
  );
}

function StatusPill({ label, tone }: { label: string; tone: 'closed' | 'open' }) {
  const { colors } = useTheme();
  return (
    <Badge
      className={cn('gap-1 border-transparent px-2.5 py-0.5', tone === 'closed' ? 'bg-secondary' : 'bg-success-soft')}
    >
      {tone === 'closed' ? <Lock size={11} color={colors.mutedForeground} /> : null}
      <Text className={cn('text-[11px] font-bold', tone === 'closed' ? 'text-muted-foreground' : 'text-success')}>
        {label}
      </Text>
    </Badge>
  );
}

/** "This post will be removed at 7:30 pm" - the server's own schedule, shown as-is. */
function RemovalNotice({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View className="mt-2.5 flex-row items-start gap-1.5 rounded-xl bg-notice px-3 py-2" accessibilityRole="text">
      <Timer size={14} color={colors.noticeForeground} />
      <Text className="flex-1 text-[12px] leading-[17px] text-notice-foreground">{text}</Text>
    </View>
  );
}

/** Shared sizing for the full-width actions under meetups and team posts. */
const ACTION = 'h-[42px] rounded-xl px-3.5 sm:h-[42px]';

// ------------------------------------------------------------------------ meetup

/** "Anyone up for ...?" - I'm in / leave, the author can close it; it expires after its time. */
export function MeetupBlock({ post, canInteract }: { post: Post; canInteract: boolean }) {
  const { colors } = useTheme();
  const participation = post.participation;
  const join = useParticipation();
  const close = useClosePost();
  if (!participation) return null;

  const location = post.details?.location;
  const ended = post.expired === true;
  const closed = post.status === 'CLOSED';
  const spots =
    participation.spotsTotal !== null
      ? `${participation.spotsLeft} of ${participation.spotsTotal} ${participation.spotsTotal === 1 ? 'spot' : 'spots'} left`
      : null;

  return (
    <View className="mb-1 mt-0.5">
      <View className="mb-1.5 flex-row flex-wrap gap-1.5">
        {post.details?.meetupCategory ? (
          <Badge className="bg-unilife-soft border-transparent px-2.5 py-0.5">
            <Text className="text-unilife text-[11px] font-bold">{meetupCategoryLabel(post.details.meetupCategory)}</Text>
          </Badge>
        ) : null}
        {ended ? (
          <StatusPill label="Event has started" tone="closed" />
        ) : closed ? (
          <StatusPill label="Closed" tone="closed" />
        ) : null}
      </View>
      {post.eventAt ? (
        <InfoLine icon={<CalendarClock size={14} color={colors.unilife} />} text={formatEventTime(post.eventAt)} />
      ) : null}
      {location ? <InfoLine icon={<MapPin size={14} color={colors.unilife} />} text={location} /> : null}
      {spots ? <InfoLine icon={<Users size={14} color={colors.unilife} />} text={spots} /> : null}

      <ParticipantRow participation={participation} noun={participation.count === 1 ? 'is in' : 'are in'} />
      {ended && post.autoDeleteAt ? (
        <RemovalNotice text={`This event has started. The post will be removed at ${clockTime(post.autoDeleteAt)}.`} />
      ) : null}

      {post.viewer.isAuthor ? (
        !closed && !ended ? (
          <Button
            variant="outline"
            className={cn(ACTION, 'mt-3')}
            onPress={() => close.mutate(post.id)}
            loading={close.isPending}
          >
            <Text className="text-primary text-[13px] font-bold">Close this meetup</Text>
          </Button>
        ) : null
      ) : canInteract && (participation.open || participation.joined) ? (
        <Button
          variant={participation.joined ? 'outline' : 'unilife'}
          className={cn(ACTION, 'mt-3', participation.joined && 'bg-unilife-soft border-unilife-border')}
          onPress={() => join.mutate({ postId: post.id, joined: !participation.joined })}
          loading={join.isPending}
          accessibilityState={{ selected: participation.joined, busy: join.isPending }}
          accessibilityLabel={participation.joined ? "You're in. Tap to leave" : "I'm in"}
        >
          {participation.joined ? (
            <>
              <Check size={16} color={colors.unilife} />
              <Text className="text-unilife text-[13.5px] font-bold">You&apos;re in · Leave</Text>
            </>
          ) : (
            <>
              <UserPlus size={16} color={colors.onAccent} />
              <Text className="text-[13.5px] font-bold">I&apos;m in</Text>
            </>
          )}
        </Button>
      ) : null}
      {errorText(join.error ?? close.error) ? (
        <Text className="text-destructive mt-2 text-xs">{errorText(join.error ?? close.error)}</Text>
      ) : null}
    </View>
  );
}

// ------------------------------------------------------------- team / hackathon

function SkillChips({ skills, label }: { skills: string[]; label: string }) {
  if (skills.length === 0) return null;
  return (
    <View className="mt-2 flex-row flex-wrap gap-1.5" accessibilityLabel={`${label}: ${skills.join(', ')}`}>
      {skills.map((skill) => (
        <Badge key={skill} className="bg-unilearn-soft border-unilearn-border px-2.5 py-0.5">
          <Text className="text-unilearn text-[11.5px] font-semibold">{skill}</Text>
        </Badge>
      ))}
    </View>
  );
}

/**
 * Teammate calls and hackathon teams share one request-to-join flow: ask (message + skills)
 * -> the author accepts or declines -> accepted people are shown as members, and the post
 * closes itself when the last place is taken.
 */
export function TeamBlock({ post, canInteract }: { post: Post; canInteract: boolean }) {
  const { colors } = useTheme();
  const router = useRouter();
  const withdraw = useWithdrawJoinRequest();
  const close = useClosePost();
  const leave = useParticipation();
  const participation = post.participation;
  const requests = post.joinRequests;
  if (!participation || !requests) return null;

  const hackathon = post.type === 'HACKATHON';
  const details = post.details ?? {};
  const closed = post.status === 'CLOSED';
  const mine = requests.mine;
  const members = hackathon ? (details.currentMembers ?? 1) + participation.count : null;

  const openRequestForm = () => router.push({ pathname: '/join-request', params: { postId: post.id } });
  const openInbox = () => router.push({ pathname: '/join-requests/[postId]', params: { postId: post.id } });
  const messageAuthor = () =>
    post.author && router.push({ pathname: '/user/[id]', params: { id: post.author.id } });

  return (
    <View className="mb-1 mt-0.5">
      <View className="mb-1.5 flex-row flex-wrap gap-1.5">
        {hackathon && details.mode ? (
          <Badge className="bg-unilearn-soft gap-1 border-transparent px-2.5 py-0.5">
            <Laptop size={12} color={colors.unilearn} />
            <Text className="text-unilearn text-[11px] font-bold">{details.mode === 'ONLINE' ? 'Online' : 'Offline'}</Text>
          </Badge>
        ) : null}
        <StatusPill label={closed ? 'Closed' : 'Open'} tone={closed ? 'closed' : 'open'} />
      </View>

      {!hackathon && details.purpose ? (
        <InfoLine
          icon={<Target size={14} color={colors.unilearn} />}
          text={`For: ${teamPurposeLabel(details.purpose, details.purposeOther)}`}
        />
      ) : null}

      {post.eventAt ? (
        <InfoLine
          icon={<CalendarClock size={14} color={colors.unilearn} />}
          text={hackathon ? formatEventTime(post.eventAt, false) : `Deadline ${formatEventTime(post.eventAt, false)}`}
        />
      ) : null}
      <InfoLine
        icon={<Users size={14} color={colors.unilearn} />}
        text={
          hackathon
            ? `Team ${members} / ${details.teamSizeCap ?? '?'}`
            : `${participation.count} of ${participation.spotsTotal ?? '?'} teammates found`
        }
      />
      {hackathon && details.rolesNeeded && details.rolesNeeded.length > 0 ? (
        <InfoLine icon={<UserPlus size={14} color={colors.unilearn} />} text={`Roles: ${details.rolesNeeded.join(', ')}`} />
      ) : null}
      <SkillChips skills={details.skills ?? []} label="Skills needed" />

      <ParticipantRow participation={participation} noun="joined" />

      {post.autoDeleteAt && closed ? (
        <RemovalNotice
          text={
            post.viewer.isAuthor
              ? `Your team is full, so the form is closed. This post will be removed at ${clockTime(post.autoDeleteAt)} unless someone leaves.`
              : `This team is full. The post will be removed at ${clockTime(post.autoDeleteAt)} unless someone leaves.`
          }
        />
      ) : null}

      {post.viewer.isAuthor ? (
        <View className="mt-3 flex-row items-center gap-2">
          <Button variant="unilearn" className={cn(ACTION, 'flex-1')} onPress={openInbox}>
            <Text className="text-[13.5px] font-bold">
              Requests{requests.pendingCount ? ` (${requests.pendingCount} new)` : ''}
            </Text>
          </Button>
          {!closed ? (
            <Button variant="outline" className={ACTION} onPress={() => close.mutate(post.id)} loading={close.isPending}>
              <Text className="text-primary text-[13px] font-bold">Close</Text>
            </Button>
          ) : null}
        </View>
      ) : !canInteract ? null : mine?.status === 'ACCEPTED' ? (
        <View className="mt-3 flex-row items-center gap-2">
          <View className="bg-success-soft h-[42px] flex-1 flex-row items-center gap-1.5 rounded-xl px-3">
            <Check size={15} color={colors.success} />
            <Text className="text-success text-[13px] font-bold">You&apos;re on the team</Text>
          </View>
          {post.author ? (
            <Button variant="outline" className={ACTION} onPress={messageAuthor} accessibilityLabel="Message the author">
              <MessageCircle size={14} color={colors.primary} />
            </Button>
          ) : null}
          <Button
            variant="outline"
            className={ACTION}
            onPress={() => leave.mutate({ postId: post.id, joined: false })}
            loading={leave.isPending}
            accessibilityLabel="Leave this team"
          >
            <Text className="text-primary text-[13px] font-bold">Leave</Text>
          </Button>
        </View>
      ) : mine?.status === 'PENDING' ? (
        <View className="mt-3 flex-row items-center gap-2">
          <View className="bg-secondary h-[42px] flex-1 justify-center rounded-xl px-3">
            <Text className="text-[12.5px] font-semibold text-subtle">Request sent - waiting for a reply</Text>
          </View>
          <Button variant="outline" className={ACTION} onPress={() => withdraw.mutate(post.id)} loading={withdraw.isPending}>
            <Text className="text-primary text-[13px] font-bold">Withdraw</Text>
          </Button>
        </View>
      ) : mine?.status === 'DECLINED' ? (
        <Text className="text-muted-foreground mt-2.5 text-xs">The author went with someone else this time.</Text>
      ) : !closed ? (
        <Button variant="unilearn" className={cn(ACTION, 'mt-3')} onPress={openRequestForm}>
          <UserPlus size={16} color={colors.onAccent} />
          <Text className="text-[13.5px] font-bold">{hackathon ? 'Request to join' : 'I have these skills'}</Text>
        </Button>
      ) : null}
      {errorText(withdraw.error ?? close.error ?? leave.error) ? (
        <Text className="text-destructive mt-2 text-xs">{errorText(withdraw.error ?? close.error ?? leave.error)}</Text>
      ) : null}
    </View>
  );
}
