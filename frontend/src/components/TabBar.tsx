import { motion } from "framer-motion";
import { NavLink, useLocation, type Location } from "react-router-dom";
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

export function TabBar({ role, screens }: { role: Role; screens: Map<string, Location> }) {
  const { pathname } = useLocation();
  const items = navigationForRole(role);

  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-[430px]">
      <div className="tabbar safe-bottom pointer-events-auto flex items-stretch justify-around px-2 pt-2">
        {items.map((item) => {
          const active = isItemActive(pathname, item);
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to + (screens.get(item.to)?.search ?? "")}
              data-current={active}
              end={item.end}
              onClick={() => haptic(item.primary ? "medium" : "light")}
              className="flex flex-1 flex-col items-center gap-1 pb-0.5"
            >
              <span className="relative flex h-[30px] w-[46px] items-center justify-center rounded-full">
                {active ? (
                  <motion.span
                    layoutId="tab-pill"
                    className="studio-pill absolute inset-0 rounded-full"
                    transition={{ type: "spring", stiffness: 420, damping: 34, mass: 0.6 }}
                  />
                ) : null}
                <Icon
                  className={cn(
                    "relative z-10 h-[22px] w-[22px] transition-colors duration-200",
                    active ? "text-white" : "text-chrome-500",
                  )}
                  strokeWidth={active ? 2.1 : 1.8}
                />
              </span>
              <span
                className={cn(
                  "text-[10px] font-medium leading-none transition-colors duration-200",
                  active ? "text-white" : "text-chrome-500",
                )}
              >
                {item.label}
              </span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
