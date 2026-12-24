import { AnimatePresence, motion } from "framer-motion";
import { useEffect, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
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

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [location.pathname]);

  if (!user) return null;

  const isHome = location.pathname === "/";

  return (
    <div className="relative min-h-[100dvh]">
      <Background />
      <HeaderVideo />
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: GLIDE }}
        className="relative z-10 mx-auto w-full max-w-[430px] px-4 pb-[calc(104px+env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top)+10px)]"
      >
        <header
          className={`flex items-start gap-3 ${isHome ? "justify-between" : "justify-end"}`}
        >
          {isHome ? (
            <div className="min-w-0 flex-1">
              <p className="scene-kicker on-video-text">{greeting()}</p>
              <h1 className="on-video-text mt-1.5 text-[26px] font-semibold leading-[1.1] tracking-[-0.04em] text-white">
                {user.first_name || displayName(user)}
              </h1>
            </div>
          ) : null}
          <Link
            to="/profile"
            aria-label="Профиль"
            className="shrink-0 rounded-full ring-1 ring-white/10 transition active:scale-95"
          >
            <Avatar user={user} size="sm" />
          </Link>
        </header>

        {isHome ? <div className="hairline-dotted mb-4 mt-3.5" /> : null}

        <AnimatePresence mode="popLayout" initial={false}>
          <motion.main
            key={location.pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.992, transition: { duration: 0.22, ease: "easeIn" } }}
            transition={{ duration: 0.46, ease: GLIDE }}
          >
            {children}
          </motion.main>
        </AnimatePresence>
      </motion.div>
      <TabBar role={user.role} />
    </div>
  );
}
