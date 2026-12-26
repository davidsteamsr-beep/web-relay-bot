import { Lenses } from "./Lenses";
import { LayoutGroup, motion } from "framer-motion";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Screen } from "../lib/screen";
import { navigationForRole } from "../navigation";
import { Link, useLocation, type Location } from "react-router-dom";
import { displayName, greeting } from "../lib/format";
import { useAuth } from "../store/AuthContext";
import { Background } from "./Background";
import { HeaderVideo } from "./HeaderVideo";
import { TabBar } from "./TabBar";
import { Avatar } from "./ui";

/** Мягкий разгон: сначала почти незаметно, к концу — уверенно. */
const GLIDE = [0.16, 1, 0.3, 1] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();

  const [screens, setScreens] = useState(() => {
    const entries = new Map<string, Location>();
    for (const item of navigationForRole(user!.role)) {
      entries.set(item.to, { ...location, pathname: item.to, search: "", hash: "", state: null });
    }
    return entries;
  });
  const scroll = useRef(new Map<string, number>());
  const path = location.pathname.replace(/\/+$/, "") || "/";
  // Bound memory for detail routes while retaining all fixed sections.
  const fixed = navigationForRole(user!.role).some(item =>
    item.to === path || item.match?.includes(path));
  const key = fixed ? path : "detail";
  const visible = new Map(screens);
  visible.set(key, { ...location, pathname: path });
  useLayoutEffect(() => {
    if (fixed || (user?.role === "ADMIN" && /^\/users\/[^/]+$/.test(path))) setScreens(visible);
    window.scrollTo(0, screens.get(key)?.pathname === path ? scroll.current.get(key) ?? 0 : 0);
    const remember = () => scroll.current.set(key, window.scrollY);
    window.addEventListener("scroll", remember, { passive: true });
    return () => window.removeEventListener("scroll", remember);
  }, [location]);

  if (!user) return null;

  const isHome = location.pathname === "/";

  return (
    <div className="relay relative min-h-[100dvh]">
      <Background />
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

        {Array.from(visible, ([slot, snapshot]) => (
          <Screen.Provider key={snapshot.pathname} value={{ active: slot === key, location: snapshot }}>
            <LayoutGroup id={snapshot.pathname}>
              <main hidden={slot !== key} data-path={snapshot.pathname} className="studio-page">
                {children}
              </main>
            </LayoutGroup>
          </Screen.Provider>
        ))}
      </motion.div>
      <TabBar role={user.role} screens={visible} />
    </div>
  );
}
