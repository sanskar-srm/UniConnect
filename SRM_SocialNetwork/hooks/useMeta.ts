import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { queryKeys } from '../lib/queryClient';

/** Categories come from the server enum - the client never hardcodes the list. */
export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => api.listCategories(),
    staleTime: 60 * 60_000,
  });
}

export function useAuthConfig() {
  return useQuery({
    queryKey: queryKeys.authConfig,
    queryFn: () => api.getAuthConfig(),
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

export function useUniversities() {
  return useQuery({
    queryKey: queryKeys.universities,
    queryFn: () => api.listUniversities(),
    staleTime: 60 * 60_000,
  });
}
