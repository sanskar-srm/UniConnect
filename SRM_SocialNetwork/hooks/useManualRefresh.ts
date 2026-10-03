import { useCallback, useState } from 'react';
import { haptics } from '../lib/haptics';

/**
 * Pull-to-refresh state that only reflects refreshes the user asked for. Lists also refetch
 * on their own (polling, focus, cache invalidation); those run silently instead of flashing
 * the spinner, which `isRefetching` alone cannot tell apart.
 */
export function useManualRefresh(refresh: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(() => {
    haptics.light();
    setRefreshing(true);
    void refresh()
      .catch(() => {
        /* the query's own error state reports it */
      })
      .finally(() => setRefreshing(false));
  }, [refresh]);

  return { refreshing, onRefresh };
}
