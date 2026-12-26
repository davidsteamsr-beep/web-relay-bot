import { useCallback, useEffect, useRef, useState } from "react";
import { extractErrorMessage } from "./api";
import type { Page } from "./types";
import { useRevalidate, useRefreshFailure } from "./screen";

export function usePaged<T extends { id: number }>(
  fetcher: (page: number) => Promise<Page<T>>,
  resetKey: string,
  onFirst?: (page: Page<T>) => void,
) {
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revision, bump] = useState(0);
  const page = useRef(0);
  const sequence = useRef(0);
  const source = useRef({ fetcher, onFirst });
  source.current = { fetcher, onFirst };

  const run = useCallback(async (append: boolean) => {
    const id = ++sequence.current;
    const { fetcher, onFirst } = source.current;
    const start = append ? page.current + 1 : 1;
    const end = Math.max(start, page.current);
    setLoadingMore(append);
    setLoading(!page.current);
    setError(null);
    try {
      // Replace the entire loaded window atomically. Deletions can shift offsets.
      const first = await fetcher(start);
      if (id !== sequence.current) return;
      const rows = [...first.items];
      let last = start;
      while (last < Math.min(end, first.pages)) {
        const next = await fetcher(++last);
        if (id !== sequence.current) return;
        rows.push(...next.items);
      }
      if (!append) onFirst?.(first);
      page.current = last;
      setTotal(first.total);
      setItems(previous => {
        const combined = append ? [...previous, ...rows] : rows;
        return Array.from(new Map(combined.map(row => [row.id, row])).values());
      });
    } catch (reason) {
      if (id === sequence.current) setError(extractErrorMessage(reason));
    } finally {
      if (id === sequence.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    page.current = 0;
    setItems([]);
    setTotal(0);
  }, [resetKey]);

  useEffect(() => {
    void run(false);
    return () => { sequence.current++; };
  }, [resetKey, revision, run]);

  const refresh = useCallback(() => bump(n => n + 1), []);
  useRefreshFailure(error, items.length > 0);
  useRevalidate(refresh, !loading);
  const hasMore = items.length < total;
  const loadMore = () => {
    if (hasMore && !loading && !loadingMore) void run(true);
  };
  return { items, total, page: page.current, loading, loadingMore, error: items.length ? null : error, hasMore,
    loadMore, refresh, setItems, setTotal };
}
