import { useCallback, useEffect, useRef, useState } from "react";

/** Fetch com refresh manual (pull-to-refresh) + polling opcional. */
export function usePolling<T>(fetcher: () => Promise<T>, intervalMs?: number, queryKey = "") {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const version = useRef(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const load = useCallback(async () => {
    const request = ++version.current;
    try {
      const result = await fetcherRef.current();
      if (request === version.current) setData(result);
    } catch {
      /* mantém dados anteriores */
    } finally {
      if (request === version.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    setData(null);
    setLoading(true);
    load();
    const timer = intervalMs ? setInterval(load, intervalMs) : undefined;
    return () => {
      version.current++;
      clearInterval(timer);
    };
  }, [load, intervalMs, queryKey]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    load();
  }, [load]);

  return { data, loading, refreshing, refresh, reload: load };
}
