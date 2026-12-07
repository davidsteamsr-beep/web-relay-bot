import { ChevronRight, UserRoundX } from "lucide-react";
import { cn } from "../lib/cn";
import { displayName } from "../lib/format";
import type { Role, User } from "../lib/types";
import { Avatar, RoleBadge } from "./ui";

export function UserCard({
  user,
  onClick,
  trailing,
  subtitle,
  className,
}: {
  user: User;
  onClick?: () => void;
  trailing?: React.ReactNode;
  subtitle?: string;
  className?: string;
}) {
  const interactive = Boolean(onClick);
  const name = displayName(user);
  const handle = user.username ? `@${user.username}` : null;
  const defaultSubtitle = handle && handle !== name ? handle : user.telegram_id ? `ID ${user.telegram_id}` : "не привязан";
  return (
    <div
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(event) => {
        if (interactive && (event.key === "Enter" || event.key === " ")) onClick?.();
      }}
      className={cn(
        "liquid-card flex items-center gap-3 rounded-[18px] px-3 py-2.5",
        interactive && "cursor-pointer transition duration-200 hover:bg-[#232326] active:scale-[0.99]",
        className,
      )}
    >
      <Avatar user={user} size="sm" className="h-11 w-11 text-[13px]" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className="truncate text-[15px] font-semibold text-white">{name}</p>
          {user.is_blocked ? (
            <UserRoundX className="h-3.5 w-3.5 shrink-0 text-[#ff6961]" />
          ) : null}
        </div>
        <p className="mt-0.5 truncate text-[13px] text-chrome-500">
          {subtitle ?? defaultSubtitle}
        </p>
      </div>
      {trailing ?? (
        <div className="flex shrink-0 items-center gap-1.5">
          <RoleBadge role={user.role} />
          {interactive ? <ChevronRight className="h-4 w-4 text-chrome-600" /> : null}
        </div>
      )}
    </div>
  );
}

export function RoleSelectLabel({ role }: { role: Role }) {
  return <RoleBadge role={role} />;
}
