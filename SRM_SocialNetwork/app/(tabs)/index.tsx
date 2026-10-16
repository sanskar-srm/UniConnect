import { useLocalSearchParams, useRouter } from 'expo-router';
import { Menu, ShieldAlert } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { FeedFilterSheet, isFiltered, NO_FILTER, type FeedFilter } from '../../components/FeedFilterSheet';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { BrandMark } from '../../components/BrandMark';
import { SearchBar } from '../../components/SearchBar';
import { ClubSearchResults } from '../../components/ClubSearchResults';
import { SectionFeed } from '../../components/SectionFeed';
import { SectionSwitcher, useSectionMeta } from '../../components/SectionSwitcher';
import { UserSearchResults } from '../../components/UserSearchResults';
import { useAuth } from '../../context/AuthContext';
import { useDrawer } from '../../context/DrawerContext';
import { usePush } from '../../context/PushContext';
import { useNavbarScroll } from '../../context/ScrollContext';
import { useCategories, usePostTypes } from '../../hooks/useMeta';
import { isVerified, verificationLabel } from '../../lib/format';
import {
  restoreHomeSection,
  sectionFromParam,
  sectionParam,
  setDepartmentFilter,
  setHomeSection,
  useHomeSection,
} from '../../lib/homeSection';
import type { PostSection } from '../../types';
import { useTheme } from '../../theme';

const SECTIONS: PostSection[] = ['UNILIFE', 'UNILEARN'];

const IDENTITY: Record<PostSection, { greeting: string; search: string }> = {
  UNILIFE: { greeting: "What's happening on campus", search: 'Search people and clubs...' },
  UNILEARN: { greeting: 'Learn, build and team up', search: 'Search people, faculty and clubs...' },
};

/** Scroll this far before the switcher slims down; a short scroll up (DIRECTION_THRESHOLD px) brings it back. */
const COLLAPSE_AFTER_Y = 80;
const DIRECTION_THRESHOLD = 40;

/**
 * Home, split into UniLife (campus life - every post at the university) and UniLearn
 * (academic - filtered by department). The switcher sits above both feeds so it stays put
 * while they scroll. Each half keeps its own scroll position, loaded pages and filters; the
 * choice is in the URL (?section=unilife|unilearn) so links, reloads and Back work, and the
 * last one is remembered for the next launch.
 */
export default function HomeScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ section?: string }>();
  const { user } = useAuth();
  const { openDrawer } = useDrawer();
  const { onScrollHandler } = useNavbarScroll();
  const { section, department } = useHomeSection();
  const reduceMotion = useReducedMotion();

  const [filters, setFilters] = useState<Record<PostSection, FeedFilter>>({ UNILIFE: NO_FILTER, UNILEARN: NO_FILTER });
  const [filterOpen, setFilterOpen] = useState(false);
  const [peopleQuery, setPeopleQuery] = useState('');
  const [compact, setCompact] = useState(false);
  // A half is mounted the first time it is opened and then kept, with its scroll position.
  const [opened, setOpened] = useState<Record<PostSection, boolean>>({ UNILIFE: false, UNILEARN: false });
  const lastY = useRef<Record<PostSection, number>>({ UNILIFE: 0, UNILEARN: 0 });
  const travel = useRef(0);

  const { data: categories } = useCategories();
  const { data: postTypes } = usePostTypes(section);
  const searching = peopleQuery.trim().length > 0;
  const canPost = user ? isVerified(user.verificationStatus) : false;

  const { permission, enable } = usePush();
  const askedNotificationRef = useRef(false);

  // Ask for notification permission when the user sees the Home Screen if not already granted.
  useEffect(() => {
    if (askedNotificationRef.current) return;
    if (permission !== 'granted' && permission !== 'blocked' && permission !== 'unsupported') {
      askedNotificationRef.current = true;
      const timer = setTimeout(() => {
        void enable();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [permission, enable]);

  // URL -> state. A section in the URL wins; otherwise the remembered one (default UniLife).
  const urlSection = sectionFromParam(params.section);
  useEffect(() => {
    if (urlSection) setHomeSection(urlSection);
    void restoreHomeSection(urlSection !== null);
  }, [urlSection]);

  // State -> URL, so a reload or a shared link opens the same half.
  useEffect(() => {
    if (urlSection !== section) router.setParams({ section: sectionParam(section) });
    setOpened((current) => (current[section] ? current : { ...current, [section]: true }));
    setCompact(false);
    travel.current = 0;
  }, [section, urlSection, router]);

  const choose = useCallback((next: PostSection) => setHomeSection(next), []);

  // Read from the scroll handlers without making them depend on `section`: they must stay
  // the same functions so the memoized feeds do not re-render when the half changes.
  const sectionRef = useRef(section);
  useEffect(() => {
    sectionRef.current = section;
  }, [section]);

  // One stable handler per half (a fresh closure each render would re-render both feeds on
  // every scroll-driven `compact` change).
  const scrollHandlers = useMemo(() => {
    const make = (from: PostSection) => (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      onScrollHandler(event);
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      const y = contentOffset.y;
      const delta = y - lastY.current[from];
      lastY.current[from] = y;
      if (from !== sectionRef.current) return;
      // Ignore the overscroll bounce at either end: it reverses direction on its own.
      const maxY = Math.max(0, contentSize.height - layoutMeasurement.height);
      if (y < 0 || y > maxY) return;
      if (y <= COLLAPSE_AFTER_Y) {
        travel.current = 0;
        setCompact(false);
        return;
      }
      // Count distance in one direction; a reversal starts over. The switcher resizing shifts
      // the list a little, so a per-event threshold flipped it back and forth (the jitter).
      travel.current = Math.sign(delta) === Math.sign(travel.current) ? travel.current + delta : delta;
      if (travel.current > DIRECTION_THRESHOLD) setCompact(true);
      else if (travel.current < -DIRECTION_THRESHOLD) setCompact(false);
    };
    return { UNILIFE: make('UNILIFE'), UNILEARN: make('UNILEARN') };
  }, [onScrollHandler]);

  const clearFilter = useMemo(() => {
    const make = (from: PostSection) => () => setFilters((current) => ({ ...current, [from]: NO_FILTER }));
    return { UNILIFE: make('UNILIFE'), UNILEARN: make('UNILEARN') };
  }, []);

  // The expanded controls' height. Kept at its largest so the switcher animating to compact
  // (which fires onLayout every frame) never changes the list's padding.
  const [controlsHeight, setControlsHeight] = useState(0);
  const [noticeHeight, setNoticeHeight] = useState(0);
  const onControlsLayout = useCallback((event: LayoutChangeEvent) => {
    const height = Math.ceil(event.nativeEvent.layout.height);
    setControlsHeight((current) => Math.max(current, height));
  }, []);
  const showNotice = !!user && !canPost && !searching;
  const topInset = controlsHeight + (showNotice ? noticeHeight : 0);

  const identity = IDENTITY[section];
  const meta = useSectionMeta(section);

  return (
    <SafeAreaView className="bg-background flex-1">
      <KeyboardAvoidingWrapper>
        {/* The header keeps a thin line in the active half's tint, so the two "worlds" read at a glance. */}
        <View
          className="bg-background flex-row items-center justify-between border-b px-4 pb-2.5 pt-2"
          style={{ borderBottomColor: meta.soft }}
        >
          <View className="shrink flex-row items-center">
            <View className="mr-2.5">
              <BrandMark size={40} />
            </View>
            <View className="shrink">
              <Text accessibilityRole="header" className="text-foreground text-[19px] font-extrabold tracking-tight">
                Uni<Text className="text-brand text-[19px] font-extrabold">Connect</Text>
              </Text>
              <Text className="text-muted-foreground text-[9.5px] font-bold tracking-[0.8px]" numberOfLines={1}>
                {user?.university.shortName ? `${user.university.shortName} • ` : ''}
                {identity.greeting.toUpperCase()}
              </Text>
            </View>
          </View>

          <Button
            variant="secondary"
            size="icon"
            haptic="selection"
            onPress={openDrawer}
            accessibilityLabel="Open navigation menu"
            className="h-10 w-10 rounded-full sm:h-10 sm:w-10"
          >
            <Menu size={20} color={colors.secondaryForeground} strokeWidth={2.2} />
          </Button>
        </View>

        <View className="flex-1">
          {searching ? (
            <UserSearchResults
              query={peopleQuery}
              onSelect={(person) => router.push({ pathname: '/user/[id]', params: { id: person.id } })}
              contentContainerStyle={{ padding: 16, paddingTop: 16 + topInset, paddingBottom: 110 }}
              onScroll={onScrollHandler}
              // Clubs are matched locally from admin content already in memory, so they appear
              // while the people request is still in flight. Only Home passes this: the chat
              // "+" and the group member picker search people and nothing else.
              ListHeaderComponent={<ClubSearchResults query={peopleQuery} />}
              idleHint="Search by name, department, or a club."
            />
          ) : (
            SECTIONS.map((item) =>
              opened[item] ? (
                <SectionPanel key={item} visible={item === section} reduceMotion={reduceMotion} direction={item === 'UNILIFE' ? -1 : 1}>
                  <SectionFeed
                    section={item}
                    active={item === section}
                    filter={filters[item]}
                    onClearFilter={clearFilter[item]}
                    department={department}
                    onDepartmentChange={setDepartmentFilter}
                    onScroll={scrollHandlers[item]}
                    canPost={canPost}
                    topInset={topInset}
                  />
                </SectionPanel>
              ) : null,
            )
          )}

          {/* Floats over the list instead of sitting above it: slimming the switcher or hiding
              the search bar mid-scroll must not resize the list, or its content jumps under the
              finger. The list is padded by the expanded height and scrolls underneath. */}
          <View className="bg-background absolute left-0 right-0 top-0 z-[2]">
            <View className="px-4 pb-1 pt-3" onLayout={onControlsLayout}>
              <SectionSwitcher value={section} onChange={choose} compact={compact} />
              {!compact ? (
                <View className="pt-2.5">
                  <SearchBar
                    value={peopleQuery}
                    onChangeText={setPeopleQuery}
                    placeholder={identity.search}
                    onFilterPress={() => setFilterOpen(true)}
                    isFilterActive={isFiltered(filters[section])}
                  />
                </View>
              ) : null}
            </View>

            {showNotice ? (
              <View
                className="flex-row items-center border-b border-notice-border bg-notice px-4 py-2.5"
                onLayout={(event) => setNoticeHeight(Math.ceil(event.nativeEvent.layout.height))}
              >
                <ShieldAlert size={16} color={colors.noticeForeground} />
                <Text className="ml-2 flex-1 text-[11.5px] leading-4 text-notice-foreground">
                  {verificationLabel(user.verificationStatus)} - you can read the feed, but posting needs a verified
                  university email.
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingWrapper>

      <FeedFilterSheet
        visible={filterOpen}
        value={filters[section]}
        types={postTypes ?? []}
        categories={section === 'UNILEARN' ? (categories ?? []) : []}
        onApply={(next) => {
          setFilters((current) => ({ ...current, [section]: next }));
          setFilterOpen(false);
        }}
        onClose={() => setFilterOpen(false)}
      />
    </SafeAreaView>
  );
}

/**
 * Both halves stay mounted (that is what keeps their scroll and pages); only the visible one
 * takes touches and is exposed to screen readers. Switching cross-fades with a short slide
 * (240 ms, opacity + transform only), or cuts instantly with "reduce motion" on.
 */
function SectionPanel({
  visible,
  reduceMotion,
  direction,
  children,
}: {
  visible: boolean;
  reduceMotion: boolean;
  direction: 1 | -1;
  children: React.ReactNode;
}) {
  const shown = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    shown.value = reduceMotion ? (visible ? 1 : 0) : withTiming(visible ? 1 : 0, { duration: 240 });
  }, [visible, reduceMotion, shown]);

  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateX: (1 - shown.value) * 24 * direction }],
  }));

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, style]}
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
    >
      {children}
    </Animated.View>
  );
}
