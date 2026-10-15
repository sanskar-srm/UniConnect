import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { ExternalLink, Megaphone, Pin, Sparkles } from 'lucide-react-native';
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
import type { AdminAnnouncement, AdminBanner, AdminPromotion } from '../../lib/adminContent';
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

// ------------------------------------------------------------------------------ banners

/**
 * A swipeable strip of images. Auto-advance is a dashboard setting, and 0 turns it off -
 * which is also what happens as soon as the member swipes, so it never fights a finger.
 */
export function AdminBanners({
  banners,
  autoplaySeconds,
}: {
  banners: AdminBanner[];
  autoplaySeconds: number;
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

      {banners.length > 1 ? (
        <View className="mt-1.5 flex-row items-center justify-center gap-1.5">
          {banners.map((banner, at) => (
            <View
              key={banner.id}
              className="h-1.5 rounded-full"
              style={{
                width: at === index ? 14 : 6,
                backgroundColor: at === index ? colors.brand : colors.border,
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
