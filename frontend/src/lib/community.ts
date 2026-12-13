import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import type { Community } from "./types";

type LoadStatus = "loading" | "ready" | "error";

interface CommunityState {
  data: Community | null;
  status: LoadStatus;
  refreshing: boolean;
  reload: () => Promise<void>;
}

/**
 * Лендинг сообщества + статус заявки.
 * Тихо перепроверяет статус при возврате в приложение (после вступления в канал).
 */
export function useCommunity(): CommunityState {
  const [data, setData] = useState<Community | null>(null);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [refreshing, setRefreshing] = useState(false);
  const inFlight = useRef(false);
  const mounted = useRef(true);

  const load = useCallback(async (silent = false) => {
    if (inFlight.current) return;
    inFlight.current = true;
    if (!silent) setRefreshing(true);
    try {
      const next = await api.community();
      if (!mounted.current) return;
      setData(next);
      setStatus("ready");
    } catch {
      if (!mounted.current) return;
      // При тихой перепроверке оставляем уже показанный экран как есть.
      if (!silent) setStatus("error");
    } finally {
      inFlight.current = false;
      if (mounted.current) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void load();
    const onVisible = () => {
      if (document.visibilityState === "visible") void load(true);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      mounted.current = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  return {
    data,
    status,
    refreshing,
    reload: () => load(true),
  };
}
