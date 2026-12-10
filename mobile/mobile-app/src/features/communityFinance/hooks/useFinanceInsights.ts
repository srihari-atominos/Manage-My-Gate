import { useCallback, useEffect, useState } from 'react';
import { communityFinanceService } from '../services/communityFinanceService';

/** Small load-state wrapper so each insight screen/card stays simple. */
function useLoader<T>(load: () => Promise<T>, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await load());
    } catch (e: any) {
      setError(e?.message || 'Could not load. Pull down to try again.');
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    if (enabled) void reload();
  }, [enabled, reload]);

  return { data, loading, error, reload, setData };
}

const loadToday = () => communityFinanceService.fetchToday();
const loadOverdue = () => communityFinanceService.fetchOverdueHomes();

export const useFinanceToday = (enabled = true) => useLoader(loadToday, enabled);
export const useOverdueHomes = () => useLoader(loadOverdue);
export const useCollectionGrid = (months = 6) =>
  useLoader(useCallback(() => communityFinanceService.fetchCollectionGrid(months), [months]));
