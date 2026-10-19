import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  BadgeCheck,
  Download,
  ExternalLink,
  FileSearch,
  FileX,
  GraduationCap,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Linking, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import {
  describeLibraryFilter,
  isLibraryFiltered,
  LibraryFilterSheet,
  NO_LIBRARY_FILTER,
  type LibraryFilter,
} from '../../components/LibraryFilterSheet';
import { LibraryDocumentSheet } from '../../components/LibraryDocumentSheet';
import { LibraryCardsSkeleton } from '../../components/ListSkeletons';
import { ScreenHeader } from '../../components/ScreenHeader';
import { SearchBar } from '../../components/SearchBar';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { useLibrary, useLibraryMeta, useRemoveUpload, useVerifyUpload } from '../../hooks/useLibrary';
import { useManualRefresh } from '../../hooks/useManualRefresh';
import { haptics } from '../../lib/haptics';
import { toast } from '../../lib/toast';
import { useTheme } from '../../theme';
import { api } from '../../lib/api';
import type { LibraryDocument, LibraryKind, LibrarySource, SemesterFilter } from '../../types';

/**
 * One shelf of UniLearn's library: Notes or PYQs, opened from the two cards at the top of
 * UniLearn. Every filter is the server's work - semester, department, course and the search
 * term all go with the request, so nothing is fetched only to be hidden.
 *
 * Semester sits on chips above the list because it is the filter people change constantly;
 * department and course live in the sheet behind the filter button, because they are set once.
 *
 * About "Not labelled": the archived documents come from a collection with **no semester and
 * no department field**, so both are read out of whatever the uploader wrote in the text. Most
 * name a semester; fewer name a department. The rest are collected under "Not labelled" rather
 * than guessed into one, and every chip carries its real count, so an empty one is visible
 * before it is tapped. A document uploaded through this app carries what its uploader picked.
 */

const KIND_COPY: Record<
  LibraryKind,
  { title: string; search: string; empty: string; emptyHint: string; share: string }
> = {
  notes: {
    title: 'Notes',
    search: 'Search notes by subject or title...',
    empty: 'No notes here yet',
    emptyHint: 'Nothing in the library matches this semester yet.',
    share: 'Share notes',
  },
  pyq: {
    title: "PYQ's",
    search: 'Search past papers by subject or title...',
    empty: 'No past papers here yet',
    emptyHint: 'Nothing in the library matches this semester yet.',
    share: 'Share a past paper',
  },
};

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
/** Long enough that typing a subject is one request, short enough to feel live. */
const SEARCH_DEBOUNCE_MS = 350;
const CARDS_PER_ROW = 2;
/** Matches the centre circle of Home's tab bar (BottomNavBar's CENTER_CIRCLE_SIZE). */
const FAB_SIZE = 62;

function isKind(value: unknown): value is LibraryKind {
  return value === 'notes' || value === 'pyq';
}

export default function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind: LibraryKind = isKind(params.kind) ? params.kind : 'notes';
  const copy = KIND_COPY[kind];

  const [semester, setSemester] = useState<SemesterFilter>(null);
  const [filter, setFilter] = useState<LibraryFilter>(NO_LIBRARY_FILTER);
  const [filterOpen, setFilterOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  /**
   * The card whose detail sheet is open, held as its identity rather than as the document
   * itself: rating one re-writes the cached page, and a snapshot taken on tap would go on
   * showing the old stars. The live row is looked up below.
   */
  const [selectedKey, setSelectedKey] = useState<{ source: LibrarySource; id: string } | null>(null);

  // The query runs on the settled text, so a fast typist sends one request, not ten.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(typed), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [typed]);

  const library = useLibrary({ kind, semester, department: filter.department, course: filter.course, search });
  const meta = useLibraryMeta();
  const verify = useVerifyUpload();
  const remove = useRemoveUpload();
  const refetch = library.refetch;
  const pullToRefresh = useManualRefresh(useCallback(() => refetch(), [refetch]));

  /** Opening a member's upload is also what counts as a download; a failure there is nobody's problem. */
  const countIfUpload = useCallback((document: LibraryDocument) => {
    if (document.source === 'upload') void api.countLibraryDownload(document.id).catch(() => undefined);
  }, []);

  /**
   * A tap opens the document's own sheet rather than the file. The file is one button away
   * inside it, and everything a card has no room for - the subject, who shared it, what
   * members rate it, the link to pass on - is in there.
   */
  const open = useCallback((document: LibraryDocument) => {
    haptics.light();
    setSelectedKey({ source: document.source, id: document.id });
  }, []);

  const download = useCallback(
    (document: LibraryDocument) => {
      const target = document.downloadUrl ?? document.viewUrl;
      if (!target) return;
      haptics.light();
      countIfUpload(document);
      void Linking.openURL(target).catch(() =>
        toast.error('Could not start the download', 'Check your connection, or try again later.'),
      );
    },
    [countIfUpload],
  );

  const verifyMutate = verify.mutate;
  const vouch = useCallback(
    (document: LibraryDocument) => {
      haptics.selection();
      verifyMutate(document.id, {
        onSuccess: () => toast.success('Verified', 'Thanks - everyone can see that it checks out.'),
        onError: () => toast.error('Could not verify that', 'Try again in a moment.'),
      });
    },
    [verifyMutate],
  );

  /**
   * An odd number of results used to leave the last card alone on its row, and a card is
   * `flex-1`, so it stretched across the full width and stopped looking like the grid. The
   * row is padded with empty cells instead, which take the leftover half and draw nothing.
   */
  const cells = useMemo<(LibraryDocument | null)[]>(() => {
    const documents = library.documents;
    const short = documents.length % CARDS_PER_ROW;
    if (short === 0) return documents;
    return [...documents, ...Array<null>(CARDS_PER_ROW - short).fill(null)];
  }, [library.documents]);

  const selected = useMemo(
    () =>
      selectedKey === null
        ? null
        : (library.documents.find(
            (document) => document.source === selectedKey.source && document.id === selectedKey.id,
          ) ?? null),
    [selectedKey, library.documents],
  );

  const removeMutate = remove.mutate;
  const takeDown = useCallback(
    (document: LibraryDocument) => {
      // An admin removing somebody else's work is a different act from withdrawing your own,
      // so it is named as one rather than hidden behind the same wording.
      const mine = document.isMine;
      Alert.alert(
        mine ? 'Remove this upload?' : `Remove ${document.uploader?.fullName ?? 'this member'}'s upload?`,
        mine
          ? 'It disappears from the library for everyone, and the PDF is deleted from Drive. This cannot be undone.'
          : 'You are removing it as an admin. It disappears from the library for everyone, and the PDF is deleted from Drive. This cannot be undone.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Remove',
            style: 'destructive',
            onPress: () =>
              removeMutate(document.id, {
                onSuccess: () =>
                  toast.success('Removed', mine ? 'Your upload and its file are gone.' : 'The upload and its file are gone.'),
                onError: () => toast.error('Could not remove it', 'Try again in a moment.'),
              }),
          },
        ],
      );
    },
    [removeMutate],
  );

  const renderDocument = useCallback(
    ({ item }: { item: LibraryDocument | null }) =>
      item ? (
        <DocumentCard
          document={item}
          onOpen={open}
          onDownload={download}
          onVerify={vouch}
          onRemove={takeDown}
        />
      ) : (
        <View className="flex-1" />
      ),
    [open, download, vouch, takeDown],
  );

  const chips = useMemo(() => {
    const counts = library.counts;
    return [
      { key: 'all' as const, value: null as SemesterFilter, label: 'All', count: counts.total },
      ...SEMESTERS.map((sem) => ({
        key: String(sem),
        value: sem as SemesterFilter,
        label: `Sem ${sem}`,
        count: counts.bySemester[String(sem)] ?? 0,
      })),
      {
        key: 'unlabelled',
        value: 'unlabelled' as SemesterFilter,
        label: 'Not labelled',
        count: counts.unlabelled,
      },
    ];
  }, [library.counts]);

  const searching = search.trim().length > 0;

  return (
    <SafeAreaView className="bg-background flex-1">
      <ScreenHeader title={copy.title} onBack={() => router.back()} />

      <KeyboardAvoidingWrapper>
        <View className="px-4 pt-3">
          <SearchBar
            value={typed}
            onChangeText={setTyped}
            placeholder={copy.search}
            onFilterPress={() => setFilterOpen(true)}
            isFilterActive={isLibraryFiltered(filter)}
          />
          {isLibraryFiltered(filter) ? (
            <Pressable
              className="mb-2 flex-row items-center active:opacity-70"
              onPress={() => setFilter(NO_LIBRARY_FILTER)}
              accessibilityRole="button"
              accessibilityLabel="Clear the department and course filter"
            >
              <Text className="text-unilearn text-[12px] font-semibold" numberOfLines={1}>
                {describeLibraryFilter(filter, meta.data?.departments ?? [])}
              </Text>
              <Text className="text-muted-foreground ml-2 text-[12px] underline">Clear</Text>
            </Pressable>
          ) : null}
        </View>

        {/* Semester chips. They sit above the list and never change height, so the list
            underneath cannot jump while it scrolls. */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          // Without this the row is a flex child beside the list and gets squeezed to a
          // sliver: a horizontal ScrollView must keep its own height, not share the column.
          style={{ flexGrow: 0, flexShrink: 0 }}
          contentContainerClassName="gap-2 px-4 pb-3"
          accessibilityRole="radiogroup"
          accessibilityLabel="Semester filter"
        >
          {chips.map((chip) => {
            const selected = chip.value === semester;
            const empty = chip.count === 0 && !selected;
            return (
              <Pressable
                key={chip.key}
                className={cn(
                  'min-h-[34px] flex-row items-center gap-1.5 rounded-full border px-3 active:opacity-80',
                  selected ? 'bg-unilearn border-unilearn' : 'bg-card border-unilearn-border',
                )}
                style={empty ? { opacity: 0.45 } : undefined}
                onPress={() => {
                  haptics.selection();
                  setSemester(chip.value);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={`${chip.label}, ${chip.count} ${chip.count === 1 ? 'document' : 'documents'}`}
              >
                <Text className={cn('text-[12.5px] font-semibold', selected ? 'text-on-accent' : 'text-unilearn')}>
                  {chip.label}
                </Text>
                {library.isSuccess ? (
                  <Text className={cn('text-[11px] font-bold', selected ? 'text-on-accent' : 'text-muted-foreground')}>
                    {chip.count}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>

        <FlatList
          data={cells}
          keyExtractor={(item, index) => item?.id ?? `empty-${index}`}
          renderItem={renderDocument}
          // Two to a row: these are things to pick from, and a grid shows twice as many
          // titles per screen. Cards in a row stretch to the tallest, so their Download
          // buttons line up.
          numColumns={CARDS_PER_ROW}
          columnWrapperStyle={{ gap: 12 }}
          // Bottom padding clears the floating Share button, so the last row of cards can
          // always be scrolled out from under it.
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: FAB_SIZE + insets.bottom + 36,
            gap: 12,
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={pullToRefresh.refreshing}
              onRefresh={pullToRefresh.onRefresh}
              tintColor={colors.unilearn}
              colors={[colors.unilearn]}
            />
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (library.hasNextPage && !library.isFetchingNextPage) void library.fetchNextPage();
          }}
          ListEmptyComponent={
            library.isLoading ? (
              <LibraryCardsSkeleton />
            ) : library.isError ? (
              <ErrorState error={library.error} onRetry={() => void library.refetch()} />
            ) : (
              <EmptyState
                icon={<FileSearch size={28} color={colors.mutedForeground} />}
                title={searching ? 'Nothing matches that search' : copy.empty}
                subtitle={
                  searching
                    ? 'Try a subject name, a paper title, or clear the search.'
                    : isLibraryFiltered(filter)
                      ? 'Nothing here matches this department and course yet.'
                      : semester === null
                        ? 'Nothing has been shared here yet.'
                        : copy.emptyHint
                }
              />
            )
          }
          ListFooterComponent={
            library.isFetchingNextPage ? (
              <LibraryCardsSkeleton count={2} />
            ) : library.documents.length > 0 && !library.hasNextPage ? (
              <Text className="text-muted-foreground my-4 text-center text-xs">
                That is everything here for now
              </Text>
            ) : null
          }
        />
      </KeyboardAvoidingWrapper>

      {/*
        Sharing sits bottom-centre, where Home's "+" is, so the one thing you can add on a
        screen is always in the same place and within thumb reach - a top-right corner is the
        hardest part of a tall phone to reach one-handed.

        It floats over the list rather than sitting in the layout, because nothing above a
        scrolling list may change height while it scrolls (Progress.md section 13); the list's
        own bottom padding leaves room so the last row of cards is never trapped underneath.

        Still only when the server has somewhere to put a PDF - otherwise the button would
        promise something this deployment cannot do.
      */}
      {meta.data?.uploadsEnabled ? (
        <View
          pointerEvents="box-none"
          style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 18 }}
          className="items-center"
        >
          <Pressable
            onPress={() => {
              haptics.selection();
              router.push({ pathname: '/library/upload', params: { kind } });
            }}
            accessibilityRole="button"
            accessibilityLabel={copy.share}
            style={{
              width: FAB_SIZE,
              height: FAB_SIZE,
              borderRadius: FAB_SIZE / 2,
              backgroundColor: colors.navbar,
              borderColor: colors.navbarBorder,
              borderWidth: 1.5,
              shadowColor: '#000000',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.35,
              shadowRadius: 10,
              elevation: 10,
            }}
            className="items-center justify-center active:opacity-90"
          >
            <Plus size={24} color={colors.brand} strokeWidth={2.6} />
          </Pressable>
        </View>
      ) : null}

      <LibraryDocumentSheet
        visible={selectedKey !== null}
        document={selected}
        onClose={() => setSelectedKey(null)}
      />

      <LibraryFilterSheet
        visible={filterOpen}
        value={filter}
        departments={meta.data?.departments ?? []}
        counts={library.counts}
        onApply={(next) => setFilter(next)}
        onClose={() => setFilterOpen(false)}
      />
    </SafeAreaView>
  );
}

/**
 * One note or paper, as half a row: what it is, which semester it says it is for, and a
 * Download button along the bottom. Tapping the body opens the document where it lives.
 *
 * A document whose file is gone (see the retired-storage note in the server's library
 * service) arrives with no links at all. It still appears - the title is real and searchable -
 * but it says so plainly and neither the body nor the button pretends to open anything.
 */
function DocumentCard({
  document,
  onOpen,
  onDownload,
  onVerify,
  onRemove,
}: {
  document: LibraryDocument;
  onOpen: (document: LibraryDocument) => void;
  onDownload: (document: LibraryDocument) => void;
  onVerify: (document: LibraryDocument) => void;
  onRemove: (document: LibraryDocument) => void;
}) {
  const { colors } = useTheme();
  const meta = [document.subject, document.course?.name ?? document.department?.shortName ?? document.branch]
    .filter(Boolean)
    .join(' • ');
  const hasFile = document.viewUrl !== null || document.downloadUrl !== null;

  // The Download button is a sibling of the card's own pressable, never a child of it: one
  // button inside another is invalid on the web build and swallows the inner tap.
  //
  // The body must NOT be `flex-1`. On the web that looked right, but Yoga reads flex-1 as a
  // zero basis with no automatic minimum, so on a phone the card took its height from the
  // footer alone and every card collapsed to its Download button. The body keeps its content
  // height, and `justify-between` is what pushes the button to the bottom of the taller
  // cards in a row.
  return (
    <View className="bg-card border-border flex-1 justify-between rounded-2xl border">
      {/* Tappable even when the file is gone: the sheet still has the title, the subject and
          the ratings, and it says plainly that there is nothing to open. */}
      <Pressable
        className="px-3 pb-2 pt-3 active:opacity-90"
        onPress={() => onOpen(document)}
        accessibilityRole="button"
        accessibilityLabel={
          hasFile ? `${document.title} - open details` : `${document.title} - open details, file unavailable`
        }
      >
        <View className="flex-row items-start gap-1">
          <Text className="flex-1 text-[13.5px] font-bold leading-[18px]" numberOfLines={3}>
            {document.title}
          </Text>
          {document.verified ? <BadgeCheck size={13} color={colors.unilearn} /> : null}
          {hasFile ? <ExternalLink size={13} color={colors.mutedForeground} /> : null}
        </View>

        {document.description ? (
          <Text className="text-muted-foreground mt-1 text-[11px] leading-[15px]" numberOfLines={2}>
            {document.description}
          </Text>
        ) : null}

        {meta ? (
          <Text className="text-muted-foreground mt-1 text-[10.5px]" numberOfLines={1}>
            {meta}
          </Text>
        ) : null}

        <View className="mt-2 flex-row items-center gap-1">
          <GraduationCap size={12} color={colors.unilearn} />
          {/* The archive has no semester field, so a document that never named one says so
              instead of being shown under a semester it may not belong to. */}
          <Text className="text-unilearn shrink text-[10.5px] font-semibold" numberOfLines={1}>
            {document.semesters.length > 0 ? `Semester ${document.semesters.join(', ')}` : 'Not labelled'}
          </Text>
        </View>

        {/* Who shared it, and where its tick stands. Archived documents say none of this. */}
        {document.source === 'upload' ? (
          <Text className="text-muted-foreground mt-1 text-[10.5px]" numberOfLines={1}>
            {document.isMine ? 'Shared by you' : `Shared by ${document.uploader?.fullName ?? 'a member'}`}
            {document.verified ? ` • verified by ${document.verifications}` : ' • not verified yet'}
          </Text>
        ) : null}
      </Pressable>

      <View className="px-3 pb-3 pt-1.5">
        {/* Anyone but the uploader can vouch for an upload, and only once. */}
        {document.canVerify ? (
          <Pressable
            className="border-unilearn-border mb-2 flex-row items-center justify-center gap-1.5 rounded-xl border py-1.5 active:opacity-80"
            onPress={() => onVerify(document)}
            accessibilityRole="button"
            accessibilityLabel={`Verify ${document.title}`}
          >
            <ShieldCheck size={12} color={colors.unilearn} />
            <Text className="text-unilearn text-[11px] font-bold">Verify</Text>
          </Pressable>
        ) : null}

        {hasFile ? (
          <View className="flex-row items-center gap-2">
            <Pressable
              className="bg-unilearn flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-2 active:opacity-85"
              onPress={() => onDownload(document)}
              accessibilityRole="button"
              accessibilityLabel={`Download ${document.title}`}
            >
              <Download size={13} color={colors.onAccent} />
              <Text className="text-on-accent text-[12px] font-bold">Download</Text>
            </Pressable>

            {/*
              Your own upload is yours to take down, and an admin may take down anyone's -
              both are `canRemove`, which the server works out, so this never offers a
              removal the server would refuse. Archived documents never show it: that
              collection is read-only.
            */}
            {document.canRemove ? (
              <Pressable
                className="border-border rounded-xl border px-2.5 py-2 active:opacity-80"
                onPress={() => onRemove(document)}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${document.title}`}
              >
                <Trash2 size={14} color={colors.mutedForeground} />
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View className="bg-secondary flex-row items-center justify-center gap-1.5 rounded-xl py-2">
            <FileX size={13} color={colors.mutedForeground} />
            <Text className="text-muted-foreground text-[11px] font-semibold">File unavailable</Text>
          </View>
        )}
      </View>
    </View>
  );
}
