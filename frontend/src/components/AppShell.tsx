import { AnimatePresence, motion } from "framer-motion";
import { useEffect, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { displayName, greeting } from "../lib/format";
import { useAuth } from "../store/AuthContext";
import { Background } from "./Background";
import { TabBar } from "./TabBar";
import { Avatar } from "./ui";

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
      <div className="mx-auto w-full max-w-[430px] px-4 pb-[calc(104px+env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top)+10px)]">
        <header
          className={`mb-4 flex items-start gap-3 ${isHome ? "justify-between" : "justify-end"}`}
        >
          {isHome ? (
            <h1 className="min-w-0 flex-1 text-[34px] font-bold leading-[1.06] tracking-[-0.03em] text-white">
              {greeting()}, {user.first_name || displayName(user)}
            </h1>
          ) : null}
          <Link
            to="/profile"
            aria-label="Профиль"
            className="shrink-0 rounded-full transition active:scale-95"
          >
            <Avatar user={user} size="sm" />
          </Link>
        </header>

        <AnimatePresence mode="wait" initial={false}>
          <motion.main
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.main>
        </AnimatePresence>
      </div>
      <TabBar role={user.role} />
    </div>
  );
}
