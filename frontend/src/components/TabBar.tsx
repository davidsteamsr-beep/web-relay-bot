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

export function TabBar({
  role,
  variant = "default",
}: {
  role: Role;
  variant?: "default" | "thermal";
}) {
  const { pathname } = useLocation();
  const items = navigationForRole(role);
  const thermal = variant === "thermal";

  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-[430px]">
      <div
        className={cn(
          "safe-bottom pointer-events-auto flex items-stretch justify-around px-2 pt-2",
          thermal ? "thermal-tabbar" : "tabbar",
        )}
      >
        {items.map((item) => {
          const active = isItemActive(pathname, item);
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => haptic(item.primary ? "medium" : "light")}
              className="flex flex-1 flex-col items-center gap-1 pb-0.5"
            >
              <span
                className={cn(
                  "flex h-[30px] w-[46px] items-center justify-center transition-colors duration-200",
                  thermal
                    ? cn(
                        "rounded-[10px] border",
                        active
                          ? "border-[#ff5a24]/60 bg-[rgba(150,28,10,0.45)] shadow-[0_0_18px_-6px_rgba(255,80,30,0.9)]"
                          : "border-transparent",
                      )
                    : cn("rounded-full", active ? "bg-white/[0.09]" : "bg-transparent"),
                )}
              >
                <Icon
                  className={cn(
                    "h-[22px] w-[22px] transition-colors duration-150",
                    thermal
                      ? active
                        ? "text-[#ff7a3a]"
                        : "text-[#a9745e]"
                      : active
                        ? "text-white"
                        : "text-chrome-500",
                  )}
                  strokeWidth={active ? 2.1 : 1.8}
                />
              </span>
              <span
                className={cn(
                  "text-[10px] font-medium leading-none transition-colors duration-150",
                  thermal
                    ? active
                      ? "text-[#ff8a4c]"
                      : "text-[#a9745e]"
                    : active
                      ? "text-white"
                      : "text-chrome-500",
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
