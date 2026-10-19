import * as Linking from 'expo-linking';
import {
  BadgeCheck,
  Download,
  FileX,
  GraduationCap,
  Share2,
  ShieldCheck,
  Star,
  User,
  X,
} from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Linking as RNLinking, Platform, Pressable, Share, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useLibraryMeta, useRateDocument, useVerifyUpload } from '../hooks/useLibrary';
import { api } from '../lib/api';
import { haptics } from '../lib/haptics';
import { toast } from '../lib/toast';
import { useTheme } from '../theme';
import type { LibraryDocument } from '../types';

/**
 * One note or past paper, in full: what it is, who shared it, what members think of it, and
 * the three things you can do with it - open the file, rate it, pass it on.
 *
 * It slides up from the bottom over whichever shelf you tapped, and it is also what a shared
 * link opens (`app/library/doc/[source]/[id].tsx`), so the same screenful of detail is reached
 * from inside the app and from a link in somebody's chat. That is why the actions live here
 * rather than in the shelf: the sheet has to work with nothing behind it.
 *
 * `document` is null while a shared link is still being fetched, which is the only time this
 * shows a spinner - a tap from the shelf already has the document in hand.
 */

const STARS = [1, 2, 3, 4, 5] as const;

interface LibraryDocumentSheetProps {
  visible: boolean;
  document: LibraryDocument | null;
  /** True while a shared link's document is being fetched. */
  isLoading?: boolean;
  /** Set when a shared link pointed at something that is gone. */
  error?: unknown;
  onClose: () => void;
  /** After the slide down has finished - where a shared link's screen leaves. */
  onClosed?: () => void;
}

export const LibraryDocumentSheet: React.FC<LibraryDocumentSheetProps> = ({
  visible,
  document,
  isLoading = false,
  error,
  onClose,
  onClosed,
}) => {
  const { colors } = useTheme();
  const meta = useLibraryMeta();
  const rate = useRateDocument();
  const verify = useVerifyUpload();

  // The star the thumb just landed on, shown filled before the server has answered. Cleared
  // when the mutation settles, by which point the document itself carries the new rating.
  const [pendingStars, setPendingStars] = useState<number | null>(null);

  const hasFile = document !== null && (document.viewUrl !== null || document.downloadUrl !== null);

  /**
   * The link that gets pasted into WhatsApp. An https link on the server when it has a public
   * URL, because that is what chat apps turn into something tappable; otherwise the app's own
   * scheme, which still works for anybody who has the app.
   */
  const shareUrl = useMemo(() => {
    if (!document) return null;
    const path = `${document.source}/${encodeURIComponent(document.id)}`;
    const base = meta.data?.shareBaseUrl;
    return base ? `${base}/${path}` : Linking.createURL(`/library/doc/${path}`);
  }, [document, meta.data?.shareBaseUrl]);

  /** Opening a member's upload is also what counts as a download; a failure there is nobody's problem. */
  const countIfUpload = useCallback((item: LibraryDocument) => {
    if (item.source === 'upload') void api.countLibraryDownload(item.id).catch(() => undefined);
  }, []);

  const download = useCallback(() => {
    if (!document) return;
    const target = document.downloadUrl ?? document.viewUrl;
    if (!target) return;
    haptics.light();
    countIfUpload(document);
    void RNLinking.openURL(target).catch(() =>
      toast.error('Could not open this file', 'Check your connection, or try again later.'),
    );
  }, [document, countIfUpload]);

  const share = useCallback(() => {
    if (!document || !shareUrl) return;
    haptics.selection();

    // iOS puts a bare `url` in its own slot (and shows a preview of it); Android has no such
    // slot, so the link has to be part of the message or nothing is pasted.
    const message = `${document.title}\n\n${shareUrl}`;
    void Share.share(
      Platform.OS === 'ios' ? { message: document.title, url: shareUrl } : { message },
      { dialogTitle: 'Share this document' },
    ).catch(() => toast.error('Could not open the share sheet', 'Try again in a moment.'));
  }, [document, shareUrl]);

  const choose = useCallback(
    (stars: number) => {
      if (!document || !document.rating.canRate) return;
      haptics.selection();
      setPendingStars(stars);
      rate.mutate(
        { source: document.source, id: document.id, stars },
        {
          onError: () => {
            setPendingStars(null);
            toast.error('Could not save that rating', 'Try again in a moment.');
          },
          onSuccess: () => setPendingStars(null),
        },
      );
    },
    [document, rate],
  );

  const vouch = useCallback(() => {
    if (!document) return;
    haptics.selection();
    verify.mutate(document.id, {
      onSuccess: () => toast.success('Verified', 'Thanks - everyone can see that it checks out.'),
      onError: () => toast.error('Could not verify that', 'Try again in a moment.'),
    });
  }, [document, verify]);

  const published = document?.publishedAt
    ? new Date(document.publishedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
    : null;

  const place = document
    ? [document.course?.name, document.department?.shortName, document.branch, document.college]
        .filter(Boolean)
        .join(' • ')
    : '';

  /**
   * The detail card's rows, built rather than written out, so a divider can sit between rows
   * and not under the last one however many of them a given document has. A row is left out
   * when the document says nothing - except the semester, where "Not labelled" IS the answer
   * (the archive has no semester field at all).
   */
  const details = useMemo(() => {
    if (!document) return [];
    const rows: { label: string; value: string; icon?: React.ReactNode }[] = [];

    if (document.subject) rows.push({ label: 'Subject', value: document.subject });
    rows.push({
      label: 'Semester',
      value: document.semesters.length > 0 ? `Semester ${document.semesters.join(', ')}` : 'Not labelled',
      icon: <GraduationCap size={13} color={colors.unilearn} />,
    });
    if (place) rows.push({ label: 'Course', value: place });
    rows.push({
      label: 'Shared by',
      value:
        document.source === 'exclutch'
          ? 'The UniLearn archive'
          : document.isMine
            ? 'You'
            : (document.uploader?.fullName ?? 'A member'),
      icon: <User size={13} color={colors.mutedForeground} />,
    });
    if (published) rows.push({ label: 'Added', value: published });
    if (document.source === 'upload') {
      rows.push({
        label: 'Verified',
        value:
          document.verifications > 0
            ? `By ${document.verifications} ${document.verifications === 1 ? 'member' : 'members'}`
            : 'Not yet',
      });
    }
    if (document.downloads > 0) rows.push({ label: 'Downloads', value: String(document.downloads) });
    return rows;
  }, [document, place, published, colors.unilearn, colors.mutedForeground]);

  return (
    <Sheet visible={visible} onClose={onClose} onClosed={onClosed} accessibilityLabel="Document details">
      {isLoading && !document ? (
        <View className="items-center py-14">
          <ActivityIndicator color={colors.unilearn} />
          <Text className="text-muted-foreground mt-3 text-[12.5px]">Opening this document…</Text>
        </View>
      ) : error && !document ? (
        <View className="items-center py-12">
          <FileX size={30} color={colors.mutedForeground} />
          <Text className="mt-3 text-center text-[15px] font-bold">This document is no longer here</Text>
          <Text className="text-muted-foreground mt-1.5 px-4 text-center text-[12.5px]">
            The link may be old, or whoever shared it has taken it down.
          </Text>
          <Button variant="secondary" className="mt-5 rounded-2xl px-6" onPress={onClose}>
            <Text>Close</Text>
          </Button>
        </View>
      ) : document ? (
        <>
          {/* ---------------------------------------------------------------- what it is */}
          <View className="flex-row items-start gap-2">
            <View className="flex-1">
              <View className="mb-1 flex-row items-center gap-1.5">
                <Text className="text-unilearn text-[11px] font-bold uppercase tracking-[0.8px]">
                  {document.kind === 'notes' ? 'Notes' : 'Past paper'}
                </Text>
                {document.verified ? <BadgeCheck size={13} color={colors.unilearn} /> : null}
              </View>
              <Text accessibilityRole="header" className="text-[17px] font-bold leading-[23px]">
                {document.title}
              </Text>
            </View>
            <Button
              variant="secondary"
              size="icon-sm"
              onPress={onClose}
              accessibilityLabel="Close"
              className="h-[34px] w-[34px] rounded-full"
            >
              <X size={18} color={colors.secondaryForeground} />
            </Button>
          </View>

          {document.description ? (
            <Text className="text-muted-foreground mt-2.5 text-[13px] leading-[19px]">{document.description}</Text>
          ) : null}

          {/* ---------------------------------------------------------------- the details */}
          <View className="bg-card border-border mt-4 rounded-2xl border px-3.5">
            {details.map((row, index) => (
              <DetailRow key={row.label} {...row} first={index === 0} />
            ))}
          </View>

          {/* ---------------------------------------------------------------- rating */}
          <View className="mt-4">
            <Text className="text-muted-foreground mb-2 text-[11px] font-bold uppercase tracking-[0.8px]">
              {document.rating.canRate ? 'Rate this' : 'Rating'}
            </Text>

            <View className="bg-card border-border flex-row items-center justify-between rounded-2xl border px-3.5 py-3">
              <View
                className="flex-row items-center gap-1"
                accessibilityRole="radiogroup"
                accessibilityLabel="Rate this document out of five"
              >
                {STARS.map((star) => {
                  // The viewer's own star while they have one, the star under the thumb while
                  // it is being saved. The average is never drawn here: a half-lit row of
                  // stars would be indistinguishable from the viewer's own rating.
                  const filledTo = pendingStars ?? document.rating.viewerStars ?? 0;
                  const filled = star <= filledTo;
                  return (
                    <Pressable
                      key={star}
                      onPress={() => choose(star)}
                      disabled={!document.rating.canRate}
                      hitSlop={6}
                      className="px-0.5 active:opacity-70"
                      accessibilityRole="radio"
                      accessibilityState={{ checked: filled, disabled: !document.rating.canRate }}
                      accessibilityLabel={`${star} ${star === 1 ? 'star' : 'stars'}`}
                    >
                      <Star
                        size={25}
                        color={filled ? colors.brand : colors.input}
                        fill={filled ? colors.brand : 'transparent'}
                        strokeWidth={2}
                      />
                    </Pressable>
                  );
                })}
              </View>

              <View className="items-end">
                {document.rating.average === null ? (
                  <Text className="text-muted-foreground text-[11.5px]">Not rated yet</Text>
                ) : (
                  <>
                    <Text className="text-[15px] font-bold leading-[18px]">
                      {document.rating.average.toFixed(1)}
                    </Text>
                    <Text className="text-muted-foreground text-[11px]">
                      {document.rating.count} {document.rating.count === 1 ? 'rating' : 'ratings'}
                    </Text>
                  </>
                )}
              </View>
            </View>

            {document.rating.canRate ? null : (
              <Text className="text-muted-foreground mt-1.5 text-[11px]">
                You shared this one, so it is for other members to rate.
              </Text>
            )}
          </View>

          {/* ---------------------------------------------------------------- actions */}
          {document.canVerify ? (
            <Pressable
              className="border-unilearn-border mt-4 flex-row items-center justify-center gap-2 rounded-2xl border py-3 active:opacity-80"
              onPress={vouch}
              disabled={verify.isPending}
              accessibilityRole="button"
              accessibilityLabel={`Verify ${document.title}`}
            >
              <ShieldCheck size={15} color={colors.unilearn} />
              <Text className="text-unilearn text-[13px] font-bold">Verify this document</Text>
            </Pressable>
          ) : null}

          <View className="mt-3 flex-row items-center gap-2.5">
            {hasFile ? (
              <Pressable
                className="bg-unilearn flex-1 flex-row items-center justify-center gap-2 rounded-2xl py-3.5 active:opacity-85"
                onPress={download}
                accessibilityRole="button"
                accessibilityLabel={`Download ${document.title}`}
              >
                <Download size={16} color={colors.onAccent} />
                <Text className="text-on-accent text-[13.5px] font-bold">Download</Text>
              </Pressable>
            ) : (
              // A document whose storage is gone (see the retired-storage note in the
              // server's library service) still has a title worth reading - it just has
              // nothing to open, and says so rather than failing on a tap.
              <View className="bg-secondary flex-1 flex-row items-center justify-center gap-2 rounded-2xl py-3.5">
                <FileX size={15} color={colors.mutedForeground} />
                <Text className="text-muted-foreground text-[12.5px] font-semibold">File unavailable</Text>
              </View>
            )}

            <Pressable
              className={cn(
                'border-border flex-row items-center justify-center gap-2 rounded-2xl border px-5 py-3.5 active:opacity-80',
                hasFile ? '' : 'flex-1',
              )}
              onPress={share}
              accessibilityRole="button"
              accessibilityLabel={`Share ${document.title}`}
            >
              <Share2 size={16} color={colors.secondaryForeground} />
              <Text className="text-[13.5px] font-bold">Share</Text>
            </Pressable>
          </View>
        </>
      ) : null}
    </Sheet>
  );
};

/** One "label — value" line of the detail card; the divider goes above all but the first. */
function DetailRow({
  label,
  value,
  icon,
  first,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
  first: boolean;
}) {
  return (
    <View
      className={cn(
        'flex-row items-start justify-between gap-3 py-2.5',
        first ? '' : 'border-border border-t',
      )}
    >
      <Text className="text-muted-foreground shrink-0 text-[12px]">{label}</Text>
      <View className="flex-1 flex-row items-center justify-end gap-1.5">
        {icon}
        <Text className="shrink text-right text-[12.5px] font-semibold" numberOfLines={3}>
          {value}
        </Text>
      </View>
    </View>
  );
}
