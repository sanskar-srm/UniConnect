import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarDays, ExternalLink, Mail, MapPin, Users } from 'lucide-react-native';
import React, { useMemo } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Text } from '@/components/ui/text';
import { ClubLogo } from '../../components/ClubLogo';
import { ScreenHeader } from '../../components/ScreenHeader';
import { EmptyState } from '../../components/StateViews';
import { useAdminContent } from '../../hooks/useAdminContent';
import { adminContentAvailable, type AdminClub, type AdminClubEvent } from '../../lib/adminContent';
import { isHappeningNow, upcomingEvents } from '../../lib/clubEvents';
import { cloudinaryImageUrl, formatEventTime, timeUntil } from '../../lib/format';
import { useTheme } from '../../theme';

/**
 * One society, laid out like a member's profile: a cover, the logo overlapping it, the name and
 * what it does, then the things you can act on - what is on, when and where it meets, its links
 * and how to reach it.
 *
 * There is no request behind this. Clubs arrive with the rest of the admin content
 * (useAdminContent) and are already in memory, so opening one is instant and works offline for
 * as long as that cache lives. The flip side is that a club can only be found here if it is in
 * that payload - which is why a missing one says "no longer listed" rather than pretending to
 * load forever.
 *
 * Everything on this page is owned by the admin dashboard, so a renamed society, a new logo, a
 * changed sign-up link or next week's event reaches students with no app release.
 *
 * Events are filtered again here rather than trusted as sent: the payload is cached, so one can
 * finish while a copy of it is still in memory (lib/clubEvents.ts).
 */
export default function ClubScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { config, clubs } = useAdminContent();

  const club = useMemo(() => clubs.find((row) => row.id === id) ?? null, [clubs, id]);
  // Recomputed per render, not memoised on the events alone: "still to come" depends on the
  // clock, and a memo keyed on an unchanged list would keep a finished event on screen.
  const events = club ? upcomingEvents(club.events) : [];

  // Still fetching, as opposed to fetched and genuinely absent. `useAdminContent` never errors
  // by design, so "no clubs at all yet" is the only signal that it may still be coming.
  const mayStillLoad = adminContentAvailable && clubs.length === 0;

  return (
    <SafeAreaView className="bg-background flex-1" edges={['top']}>
      <ScreenHeader title={club?.name ?? config.clubs.label} onBack={() => router.back()} />

      {club ? (
        <ScrollView
          contentContainerClassName="p-4 pb-10"
          showsVerticalScrollIndicator={false}
        >
          <ClubHeaderCard club={club} />

          {events.length > 0 ? (
            <Block title="What's on">
              {events.map((event) => (
                <EventCard key={event.id} event={event} clubName={club.name} />
              ))}
            </Block>
          ) : null}

          {club.meetsAt || club.meetsWhere ? (
            <Block title="When and where">
              <Card className="gap-0 rounded-2xl p-4">
                {club.meetsAt ? (
                  <Detail icon={<CalendarDays size={16} color={colors.brand} />} value={club.meetsAt} />
                ) : null}
                {club.meetsWhere ? (
                  <View className={club.meetsAt ? 'mt-3' : ''}>
                    <Detail icon={<MapPin size={16} color={colors.brand} />} value={club.meetsWhere} />
                  </View>
                ) : null}
              </Card>
            </Block>
          ) : null}

          {club.links.length > 0 ? (
            <Block title="Links">
              {club.links.map((link) => (
                <Button
                  key={`${club.id}-${link.url}`}
                  variant="secondary"
                  className="mb-2.5 h-12 flex-row justify-between rounded-2xl px-4"
                  onPress={() => void Linking.openURL(link.url).catch(() => undefined)}
                  accessibilityRole="link"
                  accessibilityLabel={`${club.name}: ${link.label}`}
                >
                  <Text className="text-secondary-foreground text-[14px] font-bold">{link.label}</Text>
                  <ExternalLink size={16} color={colors.secondaryForeground} />
                </Button>
              ))}
            </Block>
          ) : null}

          {club.contactEmail ? (
            <Block title="Get in touch">
              <Button
                variant="secondary"
                className="h-12 flex-row justify-between rounded-2xl px-4"
                onPress={() =>
                  void Linking.openURL(`mailto:${club.contactEmail}`).catch(() => undefined)
                }
                accessibilityRole="link"
                accessibilityLabel={`Email ${club.name} at ${club.contactEmail}`}
              >
                <Text className="text-secondary-foreground shrink text-[14px] font-bold" numberOfLines={1}>
                  {club.contactEmail}
                </Text>
                <Mail size={16} color={colors.secondaryForeground} />
              </Button>
            </Block>
          ) : null}
        </ScrollView>
      ) : (
        <EmptyState
          icon={<Users size={28} color={colors.mutedForeground} />}
          title={mayStillLoad ? 'Loading…' : 'This club is no longer listed'}
          subtitle={
            mayStillLoad
              ? 'Fetching the clubs directory.'
              : `It may have been removed. Open ${config.clubs.label} to see what is listed now.`
          }
        />
      )}
    </SafeAreaView>
  );
}

/** A titled run of content. Every section below the header card is one of these. */
function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="mt-4">
      <Text className="mb-2.5 text-[15px] font-bold">{title}</Text>
      {children}
    </View>
  );
}

/** An icon and a line of text, for the facts that are only ever read. */
function Detail({ icon, value }: { icon: React.ReactNode; value: string }) {
  return (
    <View className="flex-row items-start gap-2.5">
      <View className="mt-px">{icon}</View>
      <Text className="flex-1 text-[13.5px] leading-[19px] text-subtle">{value}</Text>
    </View>
  );
}

/**
 * One event. "On now" is worth more than a countdown while it is running, so it replaces it;
 * otherwise the time until it starts sits next to the date, which is what someone scanning the
 * page is actually after.
 */
function EventCard({ event, clubName }: { event: AdminClubEvent; clubName: string }) {
  const { colors } = useTheme();
  const live = isHappeningNow(event);

  return (
    <Card className="mb-2.5 gap-0 rounded-2xl p-4">
      <View className="flex-row items-start gap-2.5">
        <View className="mt-px">
          <CalendarDays size={16} color={live ? colors.success : colors.brand} />
        </View>
        <View className="flex-1">
          <Text className="text-[14.5px] font-bold">{event.title}</Text>

          <View className="mt-1 flex-row flex-wrap items-center gap-x-1.5">
            <Text className="text-muted-foreground text-[12px]">
              {formatEventTime(event.startsAt)}
              {event.endsAt ? ` – ${formatEventTime(event.endsAt)}` : ''}
            </Text>
            {live ? (
              <Text className="text-success text-[11.5px] font-bold uppercase tracking-[0.4px]">On now</Text>
            ) : (
              <Text className="text-brand text-[11.5px] font-bold">{timeUntil(event.startsAt)}</Text>
            )}
          </View>

          {event.location ? (
            <View className="mt-1.5">
              <Detail icon={<MapPin size={14} color={colors.mutedForeground} />} value={event.location} />
            </View>
          ) : null}

          {event.description ? (
            <Text className="mt-2 text-[13px] leading-[18px] text-subtle">{event.description}</Text>
          ) : null}

          {event.linkUrl ? (
            <Button
              variant="secondary"
              size="sm"
              className="border-border mt-3 h-9 self-start rounded-full border px-3.5"
              onPress={() => void Linking.openURL(event.linkUrl!).catch(() => undefined)}
              accessibilityRole="link"
              accessibilityLabel={`${clubName}: sign up for ${event.title}`}
            >
              <Text className="text-primary text-[12.5px] font-bold">Sign up</Text>
              <ExternalLink size={13} color={colors.primary} />
            </Button>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

/** The identity block: cover, logo, name, what it is. Shaped like the profile card. */
function ClubHeaderCard({ club }: { club: AdminClub }) {
  const { colors } = useTheme();
  const [width, setWidth] = React.useState(0);

  return (
    <Card
      className="gap-0 overflow-hidden rounded-3xl p-0"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {/* The club's own cover when it has one; otherwise the same tinted band a profile uses. */}
      {club.coverUrl && width > 0 ? (
        <Image
          source={{ uri: cloudinaryImageUrl(club.coverUrl, Math.round(width * 2)) }}
          style={{ width: '100%', height: 110 }}
          contentFit="cover"
          transition={220}
          cachePolicy="memory-disk"
          recyclingKey={`${club.id}-cover`}
          accessible={false}
        />
      ) : (
        <LinearGradient
          colors={[colors.brandSoft, colors.unilearnSoft]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ height: 110 }}
          pointerEvents="none"
        />
      )}

      <View className="px-[18px] pb-[18px]">
        <View className="-mt-10 flex-row">
          <View className="bg-card rounded-2xl p-1">
            <ClubLogo club={club} size={80} />
          </View>
        </View>

        <Text className="mt-3 text-[22px] font-extrabold tracking-tight">{club.name}</Text>
        {club.category ? (
          <Text className="text-brand mt-1 text-[11.5px] font-bold uppercase tracking-[0.6px]">
            {club.category}
          </Text>
        ) : null}

        {club.description ? (
          <>
            <Separator className="bg-border/60 my-4" />
            <Text className="text-[13.5px] leading-[20px] text-subtle">{club.description}</Text>
          </>
        ) : null}
      </View>
    </Card>
  );
}
