import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { queryKeys } from '../lib/queryClient';

const SEARCH_DEBOUNCE_MS = 300;
export const MIN_SEARCH_LENGTH = 2;

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

/**
 * People search. Debounced so typing "Rahul" is one request, not five; abortable, so a
 * slow response for "Rah" can never overwrite the results for "Rahul"; cached per query.
 */
export function useUserSearch(rawQuery: string) {
  const debounced = useDebouncedValue(rawQuery.trim(), SEARCH_DEBOUNCE_MS);
  const enabled = debounced.length >= MIN_SEARCH_LENGTH;

  const query = useQuery({
    queryKey: queryKeys.userSearch(debounced.toLowerCase()),
    queryFn: ({ signal }) => api.searchUsers(debounced, { limit: 20, signal }),
    enabled,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });

  return {
    ...query,
    results: enabled ? (query.data ?? []) : [],
    /** True while the user is still typing past the debounce window. */
    isDebouncing: rawQuery.trim() !== debounced,
    isActive: rawQuery.trim().length >= MIN_SEARCH_LENGTH,
  };
}

export function useUserProfile(userId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.userProfile(userId ?? 'none'),
    queryFn: () => api.getUserProfile(userId as string),
    enabled: Boolean(userId),
  });
}
