import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { AlertCircle, ExternalLink, Megaphone, Pin, Sparkles, X } from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Badge } from '@/components/ui/badge';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { cloudinaryImageUrl } from '../../lib/format';
import type {
  AdminAnnouncement,
  AdminBanner,
  AdminNotice,
  AdminPromotion,
} from '../../lib/adminContent';
import { useTheme } from '../../theme';

/**
 * The blocks an admin controls from the dashboard. They sit above the feed, and every one of
 * them is content the admin can change at any time without an app release - see
 * lib/adminContent.ts for how that works and what its limits are.
 *
 * All three are deliberately quiet: they are decoration above someone's campus feed, not the
 * reason they opened the app.
 */

/** A link an admin typed. http(s) opens the browser; anything else is treated as an in-app route. */
function openAdminLink(url: string | null, push: (path: string) => void): void {
  const target = url?.trim();
  if (!target) return;

  if (/^https?:\/\//i.test(target)) {
    void Linking.openURL(target).catch(() => undefined);
    return;
  }
  // A deep link into the app itself, e.g. "/clubs" or "/user/<id>".
  if (target.startsWith('/')) push(target);
}

// ------------------------------------------------------------------------------ notices

/**
 * A pinned notice: the one admin block a member cannot get rid of.
 *
 * That is deliberate and it is the whole reason the surface exists - an exam date, a campus
 * closure, a safety notice. It is why there is no "x" here, why the card is tinted rather than
 * plain, and why an admin is expected to give every notice an end date instead of relying on
 * anyone dismissing it. The only lever a member has is scrolling past.
 *
 * A notice is text, an image, or both; `lib/adminContent.ts` drops any row that is neither, so
 * this never renders an empty card.
 */
export function AdminNoticeCard({ notice }: { notice: AdminNotice }) {
  const router = useRouter();
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);

  return (
    <View
      className="border-brand/35 bg-brand/[0.06] mb-3 overflow-hidden rounded-2xl border"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      accessibilityRole="summary"
      accessibilityLabel={`Notice: ${notice.title}`}
    >
      {notice.imageUrl && width > 0 ? (
        <Image
          source={{ uri: cloudinaryImageUrl(notice.imageUrl, Math.round(width * 2)) }}
          style={{ width: '100%', aspectRatio: 16 / 9 }}
          contentFit="cover"
          transition={220}
          cachePolicy="memory-disk"
          recyclingKey={notice.id}
          accessible={false}
        />
      ) : null}

      <View className="gap-1.5 p-3.5">
        <View className="flex-row items-center gap-1.5">
          <AlertCircle size={12} color={colors.brand} />
          <Text className="text-brand text-[10.5px] font-bold tracking-[0.5px] uppercase">
            Notice
          </Text>
        </View>

        {notice.title ? (
          <Text className="text-foreground text-[15px] font-bold">{notice.title}</Text>
        ) : null}

        {notice.body ? (
          <Text className="text-muted-foreground text-[13px] leading-[19px]">{notice.body.trim()}</Text>
        ) : null}

        {notice.linkUrl ? (
          <Pressable
            onPress={() => openAdminLink(notice.linkUrl, (path) => router.push(path as never))}
            accessibilityRole="link"
            className="mt-1 flex-row items-center gap-1.5 active:opacity-70"
          >
            <ExternalLink size={12} color={colors.brand} />
            <Text className="text-brand text-[12px] font-bold">Open link</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

// ------------------------------------------------------------------------------ banners

/**
 * A swipeable strip of images, pinned to the top of the feed, that a member can close.
 *
 * The "x" closes the banner currently on screen rather than the whole strip: each one is a
 * separate notice from the admin, and closing today's does not mean refusing tomorrow's. The
 * dismissal is remembered on the device (lib/dismissedBanners.ts), so it does not come back on
 * the next refresh - a banner that reappears after being closed reads as a bug.
 *
 * Auto-advance is a dashboard setting, and 0 turns it off - which is also what happens as soon
 * as the member swipes, so it never fights a finger.
 */
export function AdminBanners({
  banners,
  autoplaySeconds,
  onDismiss,
}: {
  banners: AdminBanner[];
  autoplaySeconds: number;
  onDismiss: (id: string) => void;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const scroller = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const [touched, setTouched] = useState(false);

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    setWidth(event.nativeEvent.layout.width);
  }, []);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (width <= 0) return;
      setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
    },
    [width],
  );

  useEffect(() => {
    if (touched || autoplaySeconds <= 0 || banners.length < 2 || width <= 0) return;

    const timer = setInterval(() => {
      setIndex((current) => {
        const next = (current + 1) % banners.length;
        scroller.current?.scrollTo({ x: next * width, animated: true });
        return next;
      });
    }, autoplaySeconds * 1000);

    return () => clearInterval(timer);
  }, [autoplaySeconds, banners.length, touched, width]);

  if (banners.length === 0) return null;
  // Dismissing the last one in the strip leaves `index` past the end until the next scroll.
  const current = Math.min(index, banners.length - 1);

  return (
    <View className="mb-3" onLayout={onLayout}>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        onScrollBeginDrag={() => setTouched(true)}
        scrollEventThrottle={32}
        accessibilityLabel="Highlights"
      >
        {banners.map((banner) => (
          <Pressable
            key={banner.id}
            style={{ width: width || undefined }}
            disabled={!banner.linkUrl}
            onPress={() => openAdminLink(banner.linkUrl, (path) => router.push(path as never))}
            accessibilityRole={banner.linkUrl ? 'link' : 'image'}
            accessibilityLabel={banner.title}
            className="active:opacity-90"
          >
            <View className="bg-muted overflow-hidden rounded-2xl" style={{ aspectRatio: 16 / 9 }}>
              {width > 0 ? (
                <Image
                  source={{ uri: cloudinaryImageUrl(banner.imageUrl, Math.round(width * 2)) }}
                  style={{ width: '100%', height: '100%' }}
                  contentFit="cover"
                  transition={220}
                  cachePolicy="memory-disk"
                  recyclingKey={banner.id}
                  accessible={false}
                />
              ) : null}
            </View>
            {banner.title ? (
              <Text className="text-muted-foreground mt-1.5 px-0.5 text-[11.5px]" numberOfLines={1}>
                {banner.title}
              </Text>
            ) : null}
          </Pressable>
        ))}
      </ScrollView>

      {/*
        Overlaid rather than placed beside the image, so closing a banner never changes the
        strip's height and the feed below it cannot jump while someone is reading.
      */}
      <Pressable
        onPress={() => onDismiss(banners[current]!.id)}
        accessibilityRole="button"
        accessibilityLabel={`Dismiss ${banners[current]!.title || 'banner'}`}
        hitSlop={10}
        className="absolute right-2 top-2 h-7 w-7 items-center justify-center rounded-full active:opacity-70"
        // Sits on top of a photo, so it is deliberately not themed: a dark scrim with a white
        // glyph reads on any artwork, in light and dark mode alike.
        style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}
      >
        <X size={15} color="#FFFFFF" />
      </Pressable>

      {banners.length > 1 ? (
        <View className="mt-1.5 flex-row items-center justify-center gap-1.5">
          {banners.map((banner, at) => (
            <View
              key={banner.id}
              className="h-1.5 rounded-full"
              style={{
                width: at === current ? 14 : 6,
                backgroundColor: at === current ? colors.brand : colors.border,
              }}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

// --------------------------------------------------------------------------- promotions

export function AdminPromotionCard({ promotion }: { promotion: AdminPromotion }) {
  const router = useRouter();
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);

  const tap = () => openAdminLink(promotion.linkUrl, (path) => router.push(path as never));

  return (
    <View
      className="bg-card border-border mb-3 overflow-hidden rounded-2xl border"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {promotion.imageUrl && width > 0 ? (
        <Image
          source={{ uri: cloudinaryImageUrl(promotion.imageUrl, Math.round(width * 2)) }}
          style={{ width: '100%', aspectRatio: 16 / 9 }}
          contentFit="cover"
          transition={220}
          cachePolicy="memory-disk"
          recyclingKey={promotion.id}
          accessible={false}
        />
      ) : null}

      <View className="gap-1.5 p-3.5">
        <View className="flex-row items-center gap-1.5">
          <Sparkles size={12} color={colors.brand} />
          <Text className="text-brand text-[10.5px] font-bold tracking-[0.5px] uppercase">
            Promoted
          </Text>
        </View>

        <Text className="text-foreground text-[15px] font-bold" numberOfLines={2}>
          {promotion.title}
        </Text>
        <Text className="text-muted-foreground text-[13px] leading-[19px]" numberOfLines={4}>
          {promotion.body}
        </Text>

        {promotion.linkUrl ? (
          <Pressable
            onPress={tap}
            accessibilityRole="link"
            accessibilityLabel={promotion.ctaLabel ?? 'Open link'}
            className="bg-brand mt-2 min-h-[40px] flex-row items-center justify-center gap-1.5 rounded-xl active:opacity-85"
          >
            <Text className="text-on-accent text-[13px] font-bold">
              {promotion.ctaLabel ?? 'Learn more'}
            </Text>
            <ExternalLink size={13} color={colors.onAccent} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

// ------------------------------------------------------------------------ announcements

/**
 * An admin announcement. The "Admin announcement" label is not decoration: the app also has
 * faculty announcements, which belong to a person and a department, and the two must never be
 * mistaken for each other.
 */
export function AdminAnnouncementCard({ announcement }: { announcement: AdminAnnouncement }) {
  const router = useRouter();
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const [width, setWidth] = useState(0);

  const body = announcement.body.trim();
  const long = body.length > 180;

  return (
    <View
      className={cn(
        'bg-card border-border mb-3 overflow-hidden rounded-2xl border',
        announcement.pinned && 'border-brand/40',
      )}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {announcement.imageUrl && width > 0 ? (
        <Image
          source={{ uri: cloudinaryImageUrl(announcement.imageUrl, Math.round(width * 2)) }}
          style={{ width: '100%', aspectRatio: 16 / 9 }}
          contentFit="cover"
          transition={220}
          cachePolicy="memory-disk"
          recyclingKey={announcement.id}
          accessible={false}
        />
      ) : null}

      <View className="gap-1.5 p-3.5">
        <View className="flex-row flex-wrap items-center gap-1.5">
          <Badge variant="secondary" className="flex-row items-center gap-1">
            <Megaphone size={11} color={colors.secondaryForeground} />
            <Text className="text-secondary-foreground text-[10px] font-bold">
              {announcement.label}
            </Text>
          </Badge>
          {announcement.pinned ? (
            <View className="flex-row items-center gap-1">
              <Pin size={11} color={colors.brand} />
              <Text className="text-brand text-[10px] font-bold">Pinned</Text>
            </View>
          ) : null}
        </View>

        <Text className="text-foreground text-[15px] font-bold">{announcement.title}</Text>
        <Text
          className="text-muted-foreground text-[13px] leading-[19px]"
          numberOfLines={expanded ? undefined : 4}
        >
          {body}
        </Text>

        {long ? (
          <Pressable
            onPress={() => setExpanded((value) => !value)}
            accessibilityRole="button"
            className="active:opacity-70"
          >
            <Text className="text-brand mt-0.5 text-[12px] font-bold">
              {expanded ? 'Show less' : 'Read more'}
            </Text>
          </Pressable>
        ) : null}

        {announcement.linkUrl ? (
          <Pressable
            onPress={() => openAdminLink(announcement.linkUrl, (path) => router.push(path as never))}
            accessibilityRole="link"
            className="mt-1 flex-row items-center gap-1.5 active:opacity-70"
          >
            <ExternalLink size={12} color={colors.brand} />
            <Text className="text-brand text-[12px] font-bold">Open link</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
