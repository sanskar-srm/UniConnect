import { X } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, FONTS } from '../constants/theme';
import { categoryLabel, postTypeLabel } from '../lib/format';
import type { PostCategory, PostType } from '../types';
import { FilterChip } from './FilterChip';

export interface FeedFilter {
  type: PostType | null;
  category: PostCategory | null;
}

export const NO_FILTER: FeedFilter = { type: null, category: null };

export function isFiltered(filter: FeedFilter): boolean {
  return filter.type !== null || filter.category !== null;
}

/** "Polls • DSA", for the line under the search bar. */
export function describeFilter(filter: FeedFilter): string {
  return [filter.type ? postTypeLabel(filter.type) : null, filter.category ? categoryLabel(filter.category) : null]
    .filter(Boolean)
    .join(' • ');
}

interface FeedFilterSheetProps {
  visible: boolean;
  value: FeedFilter;
  /** From GET /meta/post-types, so a new post type appears here without an app change. */
  types: PostType[];
  categories: PostCategory[];
  onApply: (filter: FeedFilter) => void;
  onClose: () => void;
}

/**
 * The Home feed filter: what kind of post, and which topic. Choices are a draft until
 * "Show results", so browsing the options does not reload the feed on every tap. The filter
 * is applied by the server, page by page.
 */
export const FeedFilterSheet: React.FC<FeedFilterSheetProps> = ({
  visible,
  value,
  types,
  categories,
  onApply,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<FeedFilter>(value);

  useEffect(() => {
    if (visible) setDraft(value);
  }, [visible, value]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close filters" />
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
        <View style={styles.handle} />
        <View style={styles.headerRow}>
          <Text style={styles.title}>Filter feed</Text>
          <TouchableOpacity onPress={onClose} style={styles.close} accessibilityRole="button" accessibilityLabel="Close">
            <X size={18} color={COLORS.primaryDark} />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
          <Text style={styles.section}>Show</Text>
          <View style={styles.chips}>
            <FilterChip label="All" isActive={draft.type === null} onPress={() => setDraft({ ...draft, type: null })} />
            {types.map((type) => (
              <FilterChip
                key={type}
                label={postTypeLabel(type)}
                isActive={draft.type === type}
                onPress={() => setDraft({ ...draft, type })}
              />
            ))}
          </View>

          <Text style={styles.section}>Topic</Text>
          <View style={styles.chips}>
            <FilterChip
              label="All topics"
              isActive={draft.category === null}
              onPress={() => setDraft({ ...draft, category: null })}
            />
            {categories.map((category) => (
              <FilterChip
                key={category}
                label={categoryLabel(category)}
                isActive={draft.category === category}
                onPress={() => setDraft({ ...draft, category })}
              />
            ))}
          </View>
        </ScrollView>

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.reset, !isFiltered(draft) && styles.resetDisabled]}
            onPress={() => setDraft(NO_FILTER)}
            disabled={!isFiltered(draft)}
            accessibilityRole="button"
          >
            <Text style={styles.resetText}>Reset</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.apply}
            onPress={() => onApply(draft)}
            accessibilityRole="button"
            accessibilityLabel="Show results"
          >
            <Text style={styles.applyText}>Show results</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(37,26,20,0.35)' },
  sheet: {
    backgroundColor: '#FAF7F2',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 8,
    maxHeight: '80%',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.borderBeige,
    marginBottom: 8,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  title: { fontSize: 16, fontWeight: FONTS.bold as any, color: COLORS.darkText },
  close: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flexGrow: 0 },
  section: {
    fontSize: 12,
    fontWeight: FONTS.bold as any,
    color: COLORS.secondaryText,
    marginTop: 14,
    marginBottom: 8,
    letterSpacing: 0.3,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  reset: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.borderBeige,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  resetDisabled: { opacity: 0.5 },
  resetText: { fontSize: 14, fontWeight: FONTS.bold as any, color: COLORS.secondaryText },
  apply: {
    flex: 2,
    backgroundColor: COLORS.primaryBrown,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  applyText: { fontSize: 14, fontWeight: FONTS.bold as any, color: COLORS.whiteText },
});
