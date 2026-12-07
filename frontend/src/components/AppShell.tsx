import { AnimatePresence, motion } from "framer-motion";
import { useEffect, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../store/AuthContext";
import { Background } from "./Background";
import { TabBar } from "./TabBar";
import { Avatar, Badge, Brand } from "./ui";
import { roleLabel } from "../lib/format";

export function AppShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [location.pathname]);

  if (!user) return null;

  return (
    <div className="relative min-h-[100dvh]">
      <Background />
      <div className="mx-auto w-full max-w-[520px] px-4 pb-[calc(108px+env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top)+14px)]">
        <header className="mb-5 flex items-center justify-between">
          <Brand />
          <div className="flex items-center gap-2">
            <Badge tone="outline" className="hidden xs:inline-flex sm:inline-flex">
              {roleLabel(user.role)}
            </Badge>
            <Avatar user={user} size="xs" />
          </div>
        </header>

        <AnimatePresence mode="wait" initial={false}>
          <motion.main
            key={location.pathname}
            initial={{ opacity: 0, y: 10, filter: "blur(3px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -6, filter: "blur(2px)" }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.main>
        </AnimatePresence>
      </div>
      <TabBar role={user.role} />
    </div>
  );
}
