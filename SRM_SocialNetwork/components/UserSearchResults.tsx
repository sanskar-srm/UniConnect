import { SearchX, Users } from 'lucide-react-native';
import React from 'react';
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { MIN_SEARCH_LENGTH, useUserSearch } from '../hooks/useUsers';
import type { UserCard } from '../types';
import { UserRowsSkeleton } from './ListSkeletons';
import { EmptyState, ErrorState } from './StateViews';
import { UserResultRow } from './UserResultRow';
import { useTheme } from '../theme';

interface UserSearchResultsProps {
  query: string;
  onSelect: (user: UserCard) => void;
  renderAccessory?: (user: UserCard) => React.ReactNode;
  isBusy?: (user: UserCard) => boolean;
  isDisabled?: (user: UserCard) => boolean;
  ListHeaderComponent?: React.ReactElement | null;
  /** Shown before the user has typed enough to search. */
  idleHint?: string;
  contentContainerStyle?: StyleProp<ViewStyle>;
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
}

/**
 * Backend people search rendered as a list, with the same loading / empty / error states
 * as every other screen. Used by Home, the chat "+" flow, and the group member picker.
 */
export const UserSearchResults: React.FC<UserSearchResultsProps> = ({
  query,
  onSelect,
  renderAccessory,
  isBusy,
  isDisabled,
  ListHeaderComponent,
  idleHint = 'Search by name, department or university.',
  contentContainerStyle,
  onScroll,
}) => {
  const { colors } = useTheme();
  const search = useUserSearch(query);

  let empty: React.ReactElement;
  if (!search.isActive) {
    empty = (
      <EmptyState
        icon={<Users size={28} color={colors.mutedForeground} />}
        title="Find people on UniConnect"
        subtitle={`${idleHint} Type at least ${MIN_SEARCH_LENGTH} characters.`}
      />
    );
  } else if (search.isError) {
    empty = <ErrorState error={search.error} onRetry={() => void search.refetch()} />;
  } else if (search.isLoading || search.isDebouncing || search.isFetching) {
    empty = <UserRowsSkeleton count={4} label="Searching" />;
  } else {
    empty = (
      <EmptyState
        icon={<SearchX size={28} color={colors.mutedForeground} />}
        title="No people found"
        subtitle={`Nobody verified matches "${query.trim()}".`}
      />
    );
  }

  return (
    <FlatList
      data={search.results}
      keyExtractor={(user) => user.id}
      renderItem={({ item }) => (
        <UserResultRow
          user={item}
          onPress={() => onSelect(item)}
          accessory={renderAccessory?.(item)}
          busy={isBusy?.(item) ?? false}
          disabled={isDisabled?.(item) ?? false}
        />
      )}
      ListHeaderComponent={ListHeaderComponent}
      ListEmptyComponent={empty}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={contentContainerStyle}
      onScroll={onScroll}
      scrollEventThrottle={16}
      showsVerticalScrollIndicator={false}
    />
  );
};
