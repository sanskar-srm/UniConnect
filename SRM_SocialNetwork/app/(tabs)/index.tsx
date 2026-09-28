import { useLocalSearchParams, useRouter } from 'expo-router';
import { GraduationCap, Menu, ShieldAlert } from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FeedFilterSheet, isFiltered, NO_FILTER, type FeedFilter } from '../../components/FeedFilterSheet';
import { KeyboardAvoidingWrapper } from '../../components/KeyboardAvoidingWrapper';
import { SearchBar } from '../../components/SearchBar';
import { SectionFeed } from '../../components/SectionFeed';
import { SECTION_META, SectionSwitcher } from '../../components/SectionSwitcher';
import { UserSearchResults } from '../../components/UserSearchResults';
import { COLORS, FONTS } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { useDrawer } from '../../context/DrawerContext';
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

const SECTIONS: PostSection[] = ['UNILIFE', 'UNILEARN'];

const IDENTITY: Record<PostSection, { greeting: string; search: string }> = {
  UNILIFE: { greeting: "What's happening on campus", search: 'Search people on campus...' },
  UNILEARN: { greeting: 'Learn, build and team up', search: 'Search classmates, seniors, faculty...' },
};

/** Scroll this far before the switcher slims down; any upward scroll brings it back. */
const COLLAPSE_AFTER_Y = 80;
const DIRECTION_THRESHOLD = 8;

/**
 * Home, split into UniLife (campus life - every post at the university) and UniLearn
 * (academic - filtered by department). The switcher sits above both feeds so it stays put
 * while they scroll. Each half keeps its own scroll position, loaded pages and filters; the
 * choice is in the URL (?section=unilife|unilearn) so links, reloads and Back work, and the
 * last one is remembered for the next launch.
 */
export default function HomeScreen() {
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

  const { data: categories } = useCategories();
  const { data: postTypes } = usePostTypes(section);
  const searching = peopleQuery.trim().length > 0;
  const canPost = user ? isVerified(user.verificationStatus) : false;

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
  }, [section, urlSection, router]);

  const choose = useCallback((next: PostSection) => setHomeSection(next), []);

  const handleScroll = useCallback(
    (from: PostSection) => (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      onScrollHandler(event);
      const y = event.nativeEvent.contentOffset.y;
      const delta = y - lastY.current[from];
      lastY.current[from] = y;
      if (from !== section) return;
      if (delta > DIRECTION_THRESHOLD && y > COLLAPSE_AFTER_Y) setCompact(true);
      else if (delta < -DIRECTION_THRESHOLD || y <= COLLAPSE_AFTER_Y) setCompact(false);
    },
    [onScrollHandler, section],
  );

  const identity = IDENTITY[section];
  const meta = SECTION_META[section];

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingWrapper>
        <View style={[styles.header, { borderBottomColor: meta.soft }]}>
          <View style={styles.logoRow}>
            <View style={[styles.logoBadge, { backgroundColor: meta.accent }]}>
              <GraduationCap size={20} color={COLORS.whiteText} />
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.brandTitle}>
                Uni<Text style={styles.brandAccent}>Connect</Text>
              </Text>
              <Text style={styles.brandSubtitle} numberOfLines={1}>
                {user?.university.shortName ? `${user.university.shortName} • ` : ''}
                {identity.greeting.toUpperCase()}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.menuBtn}
            onPress={openDrawer}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Open navigation menu"
          >
            <Menu size={20} color={COLORS.primaryDark} strokeWidth={2.2} />
          </TouchableOpacity>
        </View>

        <View style={styles.stickyArea}>
          <SectionSwitcher value={section} onChange={choose} compact={compact} />
          {!compact ? (
            <View style={styles.searchWrapper}>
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

        {searching ? (
          <UserSearchResults
            query={peopleQuery}
            onSelect={(person) => router.push({ pathname: '/user/[id]', params: { id: person.id } })}
            contentContainerStyle={styles.searchResults}
            onScroll={onScrollHandler}
          />
        ) : (
          <>
            {user && !canPost ? (
              <View style={styles.verificationBanner}>
                <ShieldAlert size={16} color={COLORS.grantText} />
                <Text style={styles.verificationText}>
                  {verificationLabel(user.verificationStatus)} - you can read the feed, but posting needs a verified
                  university email.
                </Text>
              </View>
            ) : null}

            <View style={styles.panels}>
              {SECTIONS.map((item) =>
                opened[item] ? (
                  <SectionPanel key={item} visible={item === section} reduceMotion={reduceMotion} direction={item === 'UNILIFE' ? -1 : 1}>
                    <SectionFeed
                      section={item}
                      active={item === section}
                      filter={filters[item]}
                      onClearFilter={() => setFilters((current) => ({ ...current, [item]: NO_FILTER }))}
                      department={department}
                      onDepartmentChange={setDepartmentFilter}
                      onScroll={handleScroll(item)}
                      canPost={canPost}
                    />
                  </SectionPanel>
                ) : null,
              )}
            </View>
          </>
        )}
      </KeyboardAvoidingWrapper>

      <FeedFilterSheet
        visible={filterOpen}
        value={filters[section]}
        types={postTypes ?? []}
        categories={categories ?? []}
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAF7F2' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.lightBeige,
    borderBottomWidth: 2,
  },
  logoRow: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: FONTS.bold as any,
    color: COLORS.primaryDark,
    letterSpacing: -0.5,
  },
  brandAccent: { color: COLORS.accentOrange },
  brandSubtitle: {
    fontSize: 9,
    fontWeight: FONTS.bold as any,
    color: COLORS.mutedText,
    letterSpacing: 0.8,
  },
  menuBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickyArea: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
    backgroundColor: '#FAF7F2',
    zIndex: 2,
  },
  searchWrapper: { paddingTop: 10 },
  searchResults: { padding: 16, paddingBottom: 110 },
  verificationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.subCardBackground,
    borderBottomWidth: 1,
    borderBottomColor: '#F5DCA8',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  verificationText: {
    flex: 1,
    fontSize: 11.5,
    color: COLORS.grantText,
    marginLeft: 8,
    lineHeight: 16,
  },
  panels: { flex: 1 },
});
