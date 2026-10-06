import { X } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { categoryLabel, postTypeLabel } from '../lib/format';
import type { FeedFrom, PostCategory, PostType } from '../types';
import { FilterChip } from './FilterChip';
import { useTheme } from '../theme';

export interface FeedFilter {
  type: PostType | null;
  category: PostCategory | null;
  /** Everyone's posts (the default) or only your connections'. */
  from: FeedFrom;
}

export const NO_FILTER: FeedFilter = { type: null, category: null, from: 'everyone' };

export function isFiltered(filter: FeedFilter): boolean {
  return filter.type !== null || filter.category !== null || filter.from !== 'everyone';
}

/** "Connections • Polls • DSA", for the line above the feed. */
export function describeFilter(filter: FeedFilter): string {
  return [
    filter.from === 'connections' ? 'Connections' : null,
    filter.type ? postTypeLabel(filter.type) : null,
    filter.category ? categoryLabel(filter.category) : null,
  ]
    .filter(Boolean)
    .join(' • ');
}

interface FeedFilterSheetProps {
  visible: boolean;
  value: FeedFilter;
  /** From GET /meta/post-types, so a new post type appears here without an app change. */
  types: PostType[];
  /** Empty hides the Topic group (UniLife posts carry no topic). */
  categories: PostCategory[];
  /** Called once the sheet has closed. */
  onApply: (filter: FeedFilter) => void;
  onClose: () => void;
}

/**
 * The Home feed filter: whose posts (everyone or connections), what kind, and which topic. Choices are a draft until
 * "Show results", so browsing the options does not reload the feed on every tap. The filter
 * is applied by the server, page by page. Presented as a bottom sheet (swipe down to close).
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
  const [draft, setDraft] = useState<FeedFilter>(value);
  // "Show results" applies after the sheet has slid away: reloading the feed in the same
  // frame as the close made the animation stutter.
  const pending = useRef<FeedFilter | null>(null);

  useEffect(() => {
    if (visible) setDraft(value);
  }, [visible, value]);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onClosed={() => {
        const next = pending.current;
        pending.current = null;
        if (next) onApply(next);
      }}
      accessibilityLabel="Filter feed"
    >
      <View className="mb-1 flex-row items-center justify-between">
        <Text accessibilityRole="header" className="text-lg font-bold tracking-tight">
          Filter feed
        </Text>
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

      <Text className="text-muted-foreground mb-2.5 mt-4 text-[11px] font-bold uppercase tracking-[0.8px]">From</Text>
      <View className="flex-row flex-wrap gap-y-2" accessibilityRole="radiogroup" accessibilityLabel="Whose posts">
        <FilterChip
          label="Everyone"
          isActive={draft.from === 'everyone'}
          onPress={() => setDraft({ ...draft, from: 'everyone' })}
        />
        <FilterChip
          label="Connections"
          isActive={draft.from === 'connections'}
          onPress={() => setDraft({ ...draft, from: 'connections' })}
        />
      </View>

      <Text className="text-muted-foreground mb-2.5 mt-5 text-[11px] font-bold uppercase tracking-[0.8px]">Show</Text>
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

      {categories.length > 0 ? (
        <>
          <Text className="text-muted-foreground mb-2.5 mt-5 text-[11px] font-bold uppercase tracking-[0.8px]">Topic</Text>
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
        </>
      ) : null}

      <View className="mt-6 flex-row gap-2.5">
        <Button
          variant="secondary"
          size="lg"
          className="h-12 flex-1 rounded-2xl"
          onPress={() => setDraft(NO_FILTER)}
          disabled={!isFiltered(draft)}
        >
          <Text className="text-subtle font-bold">Reset</Text>
        </Button>
        <Button
          size="lg"
          className="h-12 flex-[2] rounded-2xl"
          onPress={() => {
            pending.current = draft;
            onClose();
          }}
          accessibilityLabel="Show results"
        >
          <Text className="font-bold">Show results</Text>
        </Button>
      </View>
    </Sheet>
  );
};
