import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import {
  DEFAULT_APP_CONFIG,
  EMPTY_ADMIN_CONTENT,
  adminContentAvailable,
  fetchAdminContent,
  type AdminContent,
} from '../lib/adminContent';

/**
 * Admin-managed content for the signed-in member's college.
 *
 * One query for the lot. It is deliberately NOT part of the feed's query key or loading state:
 * the feed must render the moment it has posts, whatever this is doing, and a failure here is
 * invisible rather than an error state. `fetchAdminContent` never rejects, so this query has
 * no error branch worth handling.
 *
 * `staleTime` comes from the config the admin controls, so "how often phones check" is itself
 * a dashboard setting. The first load uses the compiled-in default; from then on whatever the
 * server last said applies.
 */
export function useAdminContent() {
  const { user } = useAuth();
  const universityId = user?.university.id ?? null;

  const query = useQuery({
    queryKey: ['admin-content', universityId],
    queryFn: () => fetchAdminContent(universityId),
    // Nothing to fetch, and nothing to show, when no admin server is configured.
    enabled: adminContentAvailable,
    // A stale copy is strictly better than an empty one: keep showing the old banners while
    // the new ones load rather than blinking the top of the feed away.
    placeholderData: (previous) => previous,
    staleTime: (q) => {
      const minutes = (q.state.data as AdminContent | undefined)?.config.refreshMinutes;
      return (minutes ?? DEFAULT_APP_CONFIG.refreshMinutes) * 60_000;
    },
    gcTime: 60 * 60_000,
    retry: 1,
  });

  return query.data ?? EMPTY_ADMIN_CONTENT;
}

/**
 * Just the configuration, for callers that only need to know whether a surface exists - the
 * side drawer asking whether to show the Clubs entry, for instance. It shares the one query
 * above, so this costs no extra request.
 */
export function useAdminAppConfig() {
  return useAdminContent().config;
}
