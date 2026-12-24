import { AnimatePresence, motion } from "framer-motion";
import { useEffect, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "../lib/cn";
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
  // Термальная тема пока живёт только на главном экране админа.
  const thermal = isHome && user.role === "ADMIN";

  return (
    <div className="relative min-h-[100dvh]">
      <Background variant={thermal ? "thermal" : "default"} />
      <div className="mx-auto w-full max-w-[430px] px-4 pb-[calc(104px+env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top)+10px)]">
        <header
          className={`flex items-start gap-3 ${isHome ? "justify-between" : "justify-end"}`}
        >
          {isHome ? (
            <div className="min-w-0 flex-1">
              <p className={thermal ? "thermal-kicker" : "scene-kicker"}>{greeting()}</p>
              <h1
                className={cn(
                  "mt-1.5 font-semibold leading-[1.1] tracking-[-0.04em]",
                  thermal ? "thermal-title text-[29px] font-bold" : "text-[26px] text-white",
                )}
              >
                {user.first_name || displayName(user)}
              </h1>
            </div>
          ) : null}
          <Link
            to="/profile"
            aria-label="Профиль"
            className={cn(
              "shrink-0 rounded-full transition active:scale-95",
              thermal
                ? "ring-1 ring-[#ff5a24]/55 shadow-[0_0_20px_-4px_rgba(255,80,30,0.85)]"
                : "ring-1 ring-white/10",
            )}
          >
            <Avatar user={user} size="sm" />
          </Link>
        </header>

        {isHome ? (
          thermal ? (
            <div className="thermal-rule mb-3.5 mt-3" />
          ) : (
            <div className="hairline-dotted mb-4 mt-3.5" />
          )
        ) : null}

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
      <TabBar role={user.role} variant={thermal ? "thermal" : "default"} />
    </div>
  );
}
