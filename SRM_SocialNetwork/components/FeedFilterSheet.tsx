import { X } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { categoryLabel, postTypeLabel } from '../lib/format';
import type { PostCategory, PostType } from '../types';
import { FilterChip } from './FilterChip';
import { useTheme } from '../theme';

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
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<FeedFilter>(value);

  useEffect(() => {
    if (visible) setDraft(value);
  }, [visible, value]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable className="flex-1 bg-scrim/35" onPress={onClose} accessibilityLabel="Close filters" />
      <View
        className="bg-background max-h-[80%] rounded-t-[22px] px-4 pt-2"
        style={{ paddingBottom: Math.max(insets.bottom, 12) + 8 }}
      >
        <View className="bg-border mb-2 h-1 w-10 self-center rounded-full" />
        <View className="mb-1 flex-row items-center justify-between">
          <Text className="text-base font-bold">Filter feed</Text>
          <Button
            variant="outline"
            size="icon-sm"
            onPress={onClose}
            accessibilityLabel="Close"
            className="bg-card h-[34px] w-[34px] rounded-full"
          >
            <X size={18} color={colors.secondaryForeground} />
          </Button>
        </View>

        <ScrollView className="grow-0" contentContainerClassName="pb-2" showsVerticalScrollIndicator={false}>
          <Text className="mb-2 mt-3.5 text-xs font-bold tracking-[0.3px] text-subtle">Show</Text>
          <View className="flex-row flex-wrap gap-y-2">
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

          <Text className="mb-2 mt-3.5 text-xs font-bold tracking-[0.3px] text-subtle">Topic</Text>
          <View className="flex-row flex-wrap gap-y-2">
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

        <View className="mt-3.5 flex-row gap-2.5">
          <Button
            variant="outline"
            size="lg"
            className="bg-card h-12 flex-1 rounded-2xl"
            onPress={() => setDraft(NO_FILTER)}
            disabled={!isFiltered(draft)}
          >
            <Text className="font-bold text-subtle">Reset</Text>
          </Button>
          <Button
            size="lg"
            className="h-12 flex-[2] rounded-2xl"
            onPress={() => onApply(draft)}
            accessibilityLabel="Show results"
          >
            <Text className="font-bold">Show results</Text>
          </Button>
        </View>
      </View>
    </Modal>
  );
};
