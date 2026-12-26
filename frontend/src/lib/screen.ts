import { useToast } from "../store/ToastContext";
import { createContext, useContext, useEffect, useRef } from "react";
import type { Location } from "react-router-dom";

export const Screen = createContext<{ active: boolean; location?: Location }>({ active: true });

// Hidden screens retain their current request and state. Only visible screens
// revalidate on focus, successful writes or return after the freshness window.
export function useRevalidate(refresh: () => void, loaded: boolean) {
  const { active } = useContext(Screen);
  const last = useRef(Date.now());
  const dirty = useRef(false);
  useEffect(() => {
    if (loaded) last.current = Date.now();
  }, [loaded]);
  useEffect(() => {
    const check = () => {
      if (!active || document.hidden) return;
      if (dirty.current || Date.now() - last.current > 15000) {
        last.current = Date.now();
        dirty.current = false;
        refresh();
      }
    };
    const invalidate = () => {
      dirty.current = true;
      check();
    };
    if (loaded || dirty.current) check();
    window.addEventListener("relay:write", invalidate);
    window.addEventListener("online", invalidate);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.removeEventListener("relay:write", invalidate);
      window.removeEventListener("online", invalidate);
      document.removeEventListener("visibilitychange", check);
    };
  }, [active, loaded, refresh]);
}

export function useRefreshFailure(error: string | null, retained: boolean) {
  const toast = useToast();
  const { active } = useContext(Screen);
  useEffect(() => {
    if (active && retained && error) toast.error("Не удалось обновить данные", error);
  }, [active, retained, error, toast]);
}
