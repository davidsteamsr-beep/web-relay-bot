import { useCallback, useEffect, useRef, useState } from "react";
import { extractErrorMessage } from "../lib/api";
import type { Page } from "../lib/types";

interface PagedState<T> {
  items: T[];
  total: number;
  page: number;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  loadMore: () => void;
  refresh: () => void;
  setItems: (items: T[]) => void;
}

/**
 * Постраничная загрузка с защитой от гонок запросов.
 * resetKey меняется при смене фильтра/поиска.
 */
export function usePaged<T>(
  fetcher: (page: number) => Promise<Page<T>>,
  resetKey: string,
): PagedState<T> {
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const sequence = useRef(0);

  const run = useCallback(async (targetPage: number, append: boolean) => {
    const requestId = ++sequence.current;
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError(null);
    try {
      const result = await fetcherRef.current(targetPage);
      if (requestId !== sequence.current) return;
      setItems((previous) => (append ? [...previous, ...result.items] : result.items));
      setTotal(result.total);
      setPage(result.page);
    } catch (reason) {
      if (requestId === sequence.current) setError(extractErrorMessage(reason));
    } finally {
      if (requestId === sequence.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    sequence.current += 1;
    setItems([]);
    setTotal(0);
    setPage(1);
    setError(null);
    void run(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, reload, run]);

  const loadMore = useCallback(() => {
    if (loading || loadingMore) return;
    if (items.length >= total) return;
    void run(page + 1, true);
  }, [items.length, loading, loadingMore, page, run, total]);

  const refresh = useCallback(() => setReload((value) => value + 1), []);

  return {
    items,
    total,
    page,
    loading,
    loadingMore,
    error,
    hasMore: items.length < total,
    loadMore,
    refresh,
    setItems,
  };
}
