import { motion } from "framer-motion";
import { NavLink, useLocation } from "react-router-dom";
import { cn } from "../lib/cn";
import { haptic } from "../lib/telegram";
import type { Role } from "../lib/types";
import { navigationForRole } from "../navigation";

function isItemActive(
  pathname: string,
  item: { to: string; end?: boolean; match?: string[] },
): boolean {
  if (item.match?.length) {
    return item.match.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  }
  if (item.end || item.to === "/") return pathname === item.to;
  return pathname === item.to || pathname.startsWith(`${item.to}/`);
}

export function TabBar({ role }: { role: Role }) {
  const { pathname } = useLocation();
  const items = navigationForRole(role);

  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-[520px] px-3">
      <div className="safe-bottom">
        <div className="tabbar pointer-events-auto relative flex items-end justify-around rounded-[26px] px-1.5 pb-1.5 pt-2.5">
          {items.map((item) => {
            const active = isItemActive(pathname, item);
            const Icon = item.icon;
            if (item.primary) {
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => haptic("medium")}
                  className="group relative flex w-[58px] flex-col items-center gap-1"
                >
                  <span
                    className={cn(
                      "btn-metal -mt-6 flex h-11 w-11 items-center justify-center rounded-full",
                      active && "shadow-[0_0_28px_rgba(255,255,255,0.28)]",
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span
                    className={cn(
                      "text-[9px] font-medium tracking-[0.02em]",
                      active ? "text-white" : "text-chrome-500",
                    )}
                  >
                    {item.label}
                  </span>
                </NavLink>
              );
            }
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => haptic("light")}
                className="relative flex w-[58px] flex-col items-center gap-1 rounded-2xl py-1 text-[9px]"
              >
                {active ? (
                  <motion.span
                    layoutId="tab-active"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute -top-2.5 h-[2px] w-6 rounded-full bg-gradient-to-r from-transparent via-white to-transparent"
                  />
                ) : null}
                <Icon
                  className={cn(
                    "h-[18px] w-[18px] transition-colors duration-200",
                    active ? "text-white" : "text-chrome-600 group-hover:text-chrome-300",
                  )}
                />
                <span
                  className={cn(
                    "font-medium transition-colors duration-200",
                    active ? "text-white" : "text-chrome-500",
                  )}
                >
                  {item.label}
                </span>
              </NavLink>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
