import { Lenses } from "./Lenses";
import { LayoutGroup, motion } from "framer-motion";
import {
  startTransition,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Screen } from "../lib/screen";
import { navigationForRole } from "../navigation";
import { Link, useLocation, type Location } from "react-router-dom";
import type { Role } from "../lib/types";
import { displayName, greeting } from "../lib/format";
import { useAuth } from "../store/AuthContext";
import { HeaderVideo } from "./HeaderVideo";
import { TabBar } from "./TabBar";
import { Avatar } from "./ui";

/** Мягкий разгон: сначала почти незаметно, к концу — уверенно. */
const GLIDE = [0.16, 1, 0.3, 1] as const;

/** Пустая вкладка: путь без чужих фильтров и истории. */
function fresh(location: Location, pathname: string): Location {
  return { ...location, pathname, search: "", hash: "", state: null };
}

/** Открытый экран: адрес как есть, вместе с фильтрами в строке запроса. */
function own(location: Location, pathname: string): Location {
  return { ...location, pathname };
}

function isFixed(path: string, role: Role): boolean {
  return navigationForRole(role).some((item) => item.to === path || item.match?.includes(path));
}

/**
 * Один смонтированный экран. Провайдер мемоизирован: переход по вкладке
 * не перерисовывает соседние экраны, они живут своей жизнью.
 */
function ScreenSlot({
  active,
  location,
  children,
}: {
  active: boolean;
  location: Location;
  children: ReactNode;
}) {
  const value = useMemo(() => ({ active, location }), [active, location]);
  return (
    <Screen.Provider value={value}>
      <LayoutGroup id={location.pathname}>
        <main hidden={!active} data-path={location.pathname} className="studio-page">
          {children}
        </main>
      </LayoutGroup>
    </Screen.Provider>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  const latest = useRef(location);
  latest.current = location;

  // Открыт только текущий экран. Остальные поднимаем по одному в простое,
  // когда штора сплеша ушла: раньше все вкладки монтировались разом, и
  // телефон захлёбывался ещё до первого кадра.
  const [screens, setScreens] = useState(() => {
    const path = location.pathname.replace(/\/+$/, "") || "/";
    const key = isFixed(path, user!.role) ? path : "detail";
    return new Map([[key, own(location, path)]]);
  });
  const scroll = useRef(new Map<string, number>());

  const path = location.pathname.replace(/\/+$/, "") || "/";
  const fixed = isFixed(path, user!.role);
  // Bound memory for detail routes while retaining all fixed sections.
  const key = fixed ? path : "detail";
  const current = useMemo(() => own(location, path), [location, path]);
  const visible = new Map(screens);
  visible.set(key, current);

  useLayoutEffect(() => {
    if (fixed || (user?.role === "ADMIN" && /^\/users\/[^/]+$/.test(path))) {
      setScreens((previous) => {
        const known = previous.get(key);
        if (
          known &&
          known.pathname === path &&
          known.search === location.search &&
          known.hash === location.hash
        ) {
          return previous;
        }
        const next = new Map(previous);
        next.set(key, own(location, path));
        return next;
      });
    }
    window.scrollTo(0, screens.get(key)?.pathname === path ? scroll.current.get(key) ?? 0 : 0);
    const remember = () => scroll.current.set(key, window.scrollY);
    window.addEventListener("scroll", remember, { passive: true });
    return () => window.removeEventListener("scroll", remember);
  }, [location]);

  const warmed = useRef(false);
  // Снимок первого рендера: что уже открыто и чья это роль. Дальше вкладки
  // добавляются сами, поэтому эффект живёт ровно один раз.
  const first = useRef({ role: user!.role, open: screens });
  useEffect(() => {
    if (warmed.current) return;
    warmed.current = true;
    const rest = navigationForRole(first.current.role)
      .map((item) => item.to)
      .filter((to) => !first.current.open.has(to));
    if (!rest.length) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    // На слабом устройстве не тратим кадры на соседей: они поднимутся
    // в момент перехода, со своим скелетоном.
    if (navigator.hardwareConcurrency <= 2 || connection?.saveData) return;
    let cancelled = false;
    let started = false;
    let index = 0;
    const timers: number[] = [];
    const step = () => {
      if (cancelled || index >= rest.length) return;
      const to = rest[index++];
      startTransition(() => {
        setScreens((previous) => {
          if (previous.has(to)) return previous;
          const next = new Map(previous);
          next.set(to, fresh(latest.current, to));
          return next;
        });
      });
      timers.push(window.setTimeout(step, 450));
    };
    const start = () => {
      if (started || cancelled) return;
      started = true;
      step();
    };
    window.addEventListener("relay:splash", start);
    // Страховка: если сплеш уже был снят до монтирования оболочки.
    timers.push(window.setTimeout(start, 3200));
    return () => {
      cancelled = true;
      window.removeEventListener("relay:splash", start);
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, []);

  if (!user) return null;

  const isHome = location.pathname === "/";

  return (
    <div className="relay relative min-h-[100dvh]">
      <Lenses />
      <HeaderVideo />
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.22, ease: GLIDE }}
        className="relative z-10 mx-auto w-full max-w-[430px] px-4 pb-[calc(104px+env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top)+10px)]"
      >
        <header
          className="studio-head flex justify-between gap-3"
        >
          <span className="coin-dock" aria-hidden />
          {isHome ? (
            <div className="min-w-0 flex-1">
              <p className="scene-kicker on-video-text">{greeting()}</p>
              <h1 className="on-video-text mt-1.5 truncate text-[32px] font-semibold leading-[1.1] tracking-[-0.04em] text-white">
                {user.first_name || displayName(user)}
              </h1>
            </div>
          ) : <span className="studio-brand">WEB RELAY</span>}
          <Link
            to="/profile"
            aria-label="Профиль"
            className="shrink-0 rounded-full ring-1 ring-white/10 transition active:scale-95"
          >
            <Avatar user={user} size="sm" />
          </Link>
        </header>

        {Array.from(visible, ([slot, entry]) => (
          <ScreenSlot key={entry.pathname} active={slot === key} location={entry}>
            {children}
          </ScreenSlot>
        ))}
      </motion.div>
      <TabBar role={user.role} screens={visible} />
    </div>
  );
}
