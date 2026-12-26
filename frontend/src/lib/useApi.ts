import { useRevalidate, useRefreshFailure } from "./screen";
import { useCallback, useEffect, useRef, useState, type DependencyList } from "react";
import { extractErrorMessage } from "../lib/api";

interface ApiState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
  setData: (updater: T | ((previous: T | null) => T | null)) => void;
}

export function useApi<T>(loader: () => Promise<T>, deps: DependencyList = []): ApiState<T> {
  const [data, setDataState] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const previous = useRef(deps);
  useEffect(() => {
    const changed = deps.some((value, i) => !Object.is(previous.current[i], value));
    previous.current = deps;
    if (changed) setDataState(null);
    let cancelled = false;
    setLoading(changed || data === null);
    setError(null);
    loaderRef
      .current()
      .then((result) => {
        if (!cancelled) setDataState(result);
      })
      .catch((reason) => {
        if (!cancelled) setError(extractErrorMessage(reason));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const refresh = useCallback(() => setTick((value) => value + 1), []);

  useRefreshFailure(error, data !== null);
  useRevalidate(refresh, data !== null || !!error);

  const setData = useCallback((updater: T | ((previous: T | null) => T | null)) => {
    setDataState((previous) =>
      typeof updater === "function" ? (updater as (previous: T | null) => T | null)(previous) : updater,
    );
  }, []);

  return { data, loading, error: data === null ? error : null, refresh, setData };
}

export function useDebounced<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
