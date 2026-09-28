import { useRouter } from 'expo-router';
import {
  CalendarClock,
  Check,
  Laptop,
  Lock,
  MapPin,
  MessageCircle,
  UserPlus,
  Users,
  VenetianMask,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, FONTS } from '../constants/theme';
import { useClosePost, useParticipation, useWithdrawJoinRequest } from '../hooks/useFeed';
import { ApiError } from '../lib/api';
import {
  ASPECT_RATIO,
  cloudinaryImageUrl,
  formatEventTime,
  meetupCategoryLabel,
  timeAgo,
} from '../lib/format';
import type { Participation, Post } from '../types';
import { Avatar } from './Avatar';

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
      style={[styles.imageFrame, { aspectRatio: ASPECT_RATIO[image.aspect] }]}
      onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}
    >
      {width > 0 && !failed ? (
        <Image
          source={{ uri: cloudinaryImageUrl(image.url, width * 2) }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          onError={() => setFailed(true)}
          accessible
          accessibilityRole="image"
          accessibilityLabel={caption ? `Photo: ${caption}` : 'Photo'}
        />
      ) : null}
      {failed ? <Text style={styles.imageFailed}>This photo could not be loaded</Text> : null}
    </View>
  );
}

// -------------------------------------------------------------------- confession

/** Replaces the author header on a confession. There is no author in the payload to show. */
export function AnonymousHeader({ post }: { post: Post }) {
  return (
    <View style={styles.anonRow}>
      <View style={styles.anonAvatar}>
        <VenetianMask size={22} color={COLORS.confessionInk} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.anonName}>
          Anonymous{post.viewer.isAuthor ? <Text style={styles.anonYou}> (you)</Text> : null}
        </Text>
        <Text style={styles.anonMeta}>Confession • {timeAgo(post.createdAt)}</Text>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- participants

function ParticipantRow({ participation, noun }: { participation: Participation; noun: string }) {
  if (participation.count === 0) return null;
  return (
    <View style={styles.participants} accessibilityLabel={`${participation.count} ${noun}`}>
      <View style={styles.avatarStack}>
        {participation.preview.map((person, index) => (
          <View key={person.id} style={[styles.stackItem, index > 0 && styles.stackOverlap]}>
            <Avatar name={person.fullName} uri={person.avatarUrl} size={26} role={person.role} />
          </View>
        ))}
      </View>
      <Text style={styles.participantText}>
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
    <View style={styles.infoLine}>
      {icon}
      <Text style={styles.infoText} numberOfLines={2}>
        {text}
      </Text>
    </View>
  );
}

function StatusPill({ label, tone }: { label: string; tone: 'closed' | 'open' }) {
  return (
    <View style={[styles.statusPill, tone === 'closed' ? styles.statusClosed : styles.statusOpen]}>
      {tone === 'closed' ? <Lock size={11} color={COLORS.mutedText} /> : null}
      <Text style={[styles.statusText, tone === 'closed' && { color: COLORS.mutedText }]}>{label}</Text>
    </View>
  );
}

// ------------------------------------------------------------------------ meetup

/** "Anyone up for ...?" - I'm in / leave, the author can close it; it expires after its time. */
export function MeetupBlock({ post, canInteract }: { post: Post; canInteract: boolean }) {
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
    <View style={styles.block}>
      <View style={styles.infoWrap}>
        {post.details?.meetupCategory ? (
          <View style={styles.categoryChip}>
            <Text style={styles.categoryText}>{meetupCategoryLabel(post.details.meetupCategory)}</Text>
          </View>
        ) : null}
        {ended ? <StatusPill label="Happened" tone="closed" /> : closed ? <StatusPill label="Closed" tone="closed" /> : null}
      </View>
      {post.eventAt ? (
        <InfoLine icon={<CalendarClock size={14} color={COLORS.unilife} />} text={formatEventTime(post.eventAt)} />
      ) : null}
      {location ? <InfoLine icon={<MapPin size={14} color={COLORS.unilife} />} text={location} /> : null}
      {spots ? <InfoLine icon={<Users size={14} color={COLORS.unilife} />} text={spots} /> : null}

      <ParticipantRow participation={participation} noun={participation.count === 1 ? 'is in' : 'are in'} />

      {post.viewer.isAuthor ? (
        !closed && !ended ? (
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => close.mutate(post.id)}
            disabled={close.isPending}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryText}>{close.isPending ? 'Closing...' : 'Close this meetup'}</Text>
          </TouchableOpacity>
        ) : null
      ) : canInteract && (participation.open || participation.joined) ? (
        <TouchableOpacity
          style={[styles.primaryBtn, participation.joined && styles.joinedBtn]}
          onPress={() => join.mutate({ postId: post.id, joined: !participation.joined })}
          disabled={join.isPending}
          accessibilityRole="button"
          accessibilityState={{ selected: participation.joined, busy: join.isPending }}
          accessibilityLabel={participation.joined ? "You're in. Tap to leave" : "I'm in"}
        >
          {join.isPending ? (
            <ActivityIndicator size="small" color={participation.joined ? COLORS.unilife : COLORS.whiteText} />
          ) : participation.joined ? (
            <>
              <Check size={16} color={COLORS.unilife} />
              <Text style={[styles.primaryText, styles.joinedText]}>You&apos;re in · Leave</Text>
            </>
          ) : (
            <>
              <UserPlus size={16} color={COLORS.whiteText} />
              <Text style={styles.primaryText}>I&apos;m in</Text>
            </>
          )}
        </TouchableOpacity>
      ) : null}
      {errorText(join.error ?? close.error) ? <Text style={styles.error}>{errorText(join.error ?? close.error)}</Text> : null}
    </View>
  );
}

// ------------------------------------------------------------- team / hackathon

function SkillChips({ skills, label }: { skills: string[]; label: string }) {
  if (skills.length === 0) return null;
  return (
    <View style={styles.skillsWrap} accessibilityLabel={`${label}: ${skills.join(', ')}`}>
      {skills.map((skill) => (
        <View key={skill} style={styles.skillChip}>
          <Text style={styles.skillText}>{skill}</Text>
        </View>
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
  const router = useRouter();
  const withdraw = useWithdrawJoinRequest();
  const close = useClosePost();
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
    <View style={styles.block}>
      <View style={styles.infoWrap}>
        {hackathon && details.mode ? (
          <View style={[styles.categoryChip, styles.learnChip]}>
            <Laptop size={12} color={COLORS.unilearn} />
            <Text style={[styles.categoryText, { color: COLORS.unilearn }]}>
              {details.mode === 'ONLINE' ? 'Online' : 'Offline'}
            </Text>
          </View>
        ) : null}
        <StatusPill label={closed ? 'Closed' : 'Open'} tone={closed ? 'closed' : 'open'} />
      </View>

      {post.eventAt ? (
        <InfoLine
          icon={<CalendarClock size={14} color={COLORS.unilearn} />}
          text={hackathon ? formatEventTime(post.eventAt, false) : `Deadline ${formatEventTime(post.eventAt, false)}`}
        />
      ) : null}
      <InfoLine
        icon={<Users size={14} color={COLORS.unilearn} />}
        text={
          hackathon
            ? `Team ${members} / ${details.teamSizeCap ?? '?'}`
            : `${participation.count} of ${participation.spotsTotal ?? '?'} teammates found`
        }
      />
      {hackathon && details.rolesNeeded && details.rolesNeeded.length > 0 ? (
        <InfoLine icon={<UserPlus size={14} color={COLORS.unilearn} />} text={`Roles: ${details.rolesNeeded.join(', ')}`} />
      ) : null}
      <SkillChips skills={details.skills ?? []} label="Skills needed" />

      <ParticipantRow participation={participation} noun="joined" />

      {post.viewer.isAuthor ? (
        <View style={styles.btnRow}>
          <TouchableOpacity style={[styles.primaryBtn, styles.learnBtn, { flex: 1 }]} onPress={openInbox} accessibilityRole="button">
            <Text style={styles.primaryText}>
              Requests{requests.pendingCount ? ` (${requests.pendingCount} new)` : ''}
            </Text>
          </TouchableOpacity>
          {!closed ? (
            <TouchableOpacity
              style={[styles.secondaryBtn, styles.btnGap]}
              onPress={() => close.mutate(post.id)}
              disabled={close.isPending}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryText}>{close.isPending ? 'Closing...' : 'Close'}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : !canInteract ? null : mine?.status === 'ACCEPTED' ? (
        <View style={styles.btnRow}>
          <View style={[styles.acceptedPill, { flex: 1 }]}>
            <Check size={15} color={COLORS.successGreen} />
            <Text style={styles.acceptedText}>You&apos;re on the team</Text>
          </View>
          {post.author ? (
            <TouchableOpacity style={[styles.secondaryBtn, styles.btnGap]} onPress={messageAuthor} accessibilityRole="button">
              <MessageCircle size={14} color={COLORS.primaryBrown} />
              <Text style={[styles.secondaryText, { marginLeft: 5 }]}>Message</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : mine?.status === 'PENDING' ? (
        <View style={styles.btnRow}>
          <View style={[styles.pendingPill, { flex: 1 }]}>
            <Text style={styles.pendingText}>Request sent - waiting for a reply</Text>
          </View>
          <TouchableOpacity
            style={[styles.secondaryBtn, styles.btnGap]}
            onPress={() => withdraw.mutate(post.id)}
            disabled={withdraw.isPending}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryText}>{withdraw.isPending ? '...' : 'Withdraw'}</Text>
          </TouchableOpacity>
        </View>
      ) : mine?.status === 'DECLINED' ? (
        <Text style={styles.muted}>The author went with someone else this time.</Text>
      ) : !closed ? (
        <TouchableOpacity style={[styles.primaryBtn, styles.learnBtn]} onPress={openRequestForm} accessibilityRole="button">
          <UserPlus size={16} color={COLORS.whiteText} />
          <Text style={styles.primaryText}>{hackathon ? 'Request to join' : 'I have these skills'}</Text>
        </TouchableOpacity>
      ) : null}
      {errorText(withdraw.error ?? close.error) ? (
        <Text style={styles.error}>{errorText(withdraw.error ?? close.error)}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  imageFrame: {
    width: '100%',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: COLORS.skeletonBase,
    marginTop: 4,
    marginBottom: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageFailed: { fontSize: 12, color: COLORS.mutedText },
  anonRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  anonAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.confessionSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  anonName: { fontSize: 14, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  anonYou: { fontSize: 12, fontWeight: FONTS.regular as any, color: COLORS.mutedText },
  anonMeta: { fontSize: 11.5, color: COLORS.confessionInk, marginTop: 2 },
  block: { marginTop: 2, marginBottom: 4 },
  infoWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 6 },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.unilifeSoft,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  learnChip: { backgroundColor: COLORS.unilearnSoft },
  categoryText: { fontSize: 11, fontWeight: FONTS.bold as any, color: COLORS.unilife },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusOpen: { backgroundColor: COLORS.successGreenSoft },
  statusClosed: { backgroundColor: COLORS.lightBeige },
  statusText: { fontSize: 11, fontWeight: FONTS.bold as any, color: COLORS.successGreen },
  infoLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  infoText: { flex: 1, fontSize: 12.5, color: COLORS.secondaryText },
  participants: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  avatarStack: { flexDirection: 'row' },
  stackItem: { borderRadius: 14, borderWidth: 2, borderColor: COLORS.cardBackground },
  stackOverlap: { marginLeft: -9 },
  participantText: { flex: 1, fontSize: 12, color: COLORS.secondaryText, marginLeft: 8 },
  skillsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  skillChip: {
    backgroundColor: COLORS.unilearnSoft,
    borderColor: COLORS.unilearnBorder,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  skillText: { fontSize: 11.5, fontWeight: FONTS.semibold as any, color: COLORS.unilearn },
  btnRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  btnGap: { marginLeft: 8, marginTop: 0 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: COLORS.unilife,
    marginTop: 12,
    paddingHorizontal: 14,
  },
  learnBtn: { backgroundColor: COLORS.unilearn },
  joinedBtn: { backgroundColor: COLORS.unilifeSoft, borderWidth: 1, borderColor: COLORS.unilifeBorder },
  primaryText: { color: COLORS.whiteText, fontSize: 13.5, fontWeight: FONTS.bold as any },
  joinedText: { color: COLORS.unilife },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    backgroundColor: COLORS.cardBackground,
    paddingHorizontal: 14,
    marginTop: 12,
  },
  secondaryText: { fontSize: 13, fontWeight: FONTS.bold as any, color: COLORS.primaryBrown },
  acceptedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: COLORS.successGreenSoft,
    paddingHorizontal: 12,
  },
  acceptedText: { fontSize: 13, fontWeight: FONTS.bold as any, color: COLORS.successGreen },
  pendingPill: {
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: COLORS.lightBeige,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  pendingText: { fontSize: 12.5, color: COLORS.secondaryText, fontWeight: FONTS.semibold as any },
  muted: { fontSize: 12, color: COLORS.mutedText, marginTop: 10 },
  error: { fontSize: 12, color: COLORS.errorRed, marginTop: 8 },
});
