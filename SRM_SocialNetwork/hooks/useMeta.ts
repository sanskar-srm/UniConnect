import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { queryKeys } from '../lib/queryClient';
import type { PostSection } from '../types';

/** Categories come from the server enum - the client never hardcodes the list. */
export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => api.listCategories(),
    staleTime: 60 * 60_000,
  });
}

/** Post types for the feed filter - from the server enum, so new types appear without an app change. */
/** The feed filter's types - for one half of the home page when a section is given. */
export function usePostTypes(section?: PostSection) {
  return useQuery({
    queryKey: section ? queryKeys.sectionPostTypes(section) : queryKeys.postTypes,
    queryFn: () => api.listPostTypes(section),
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

/**
 * Departments (in form order) with their branches, from the database for the user's own
 * university - never a local list. Branch is a dependent field: only a department with
 * branches offers one.
 */
export function useDepartments(universityId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.departments(universityId ?? 'none'),
    queryFn: () => api.listDepartments(universityId as string),
    enabled: Boolean(universityId),
    staleTime: 60 * 60_000,
  });
}
