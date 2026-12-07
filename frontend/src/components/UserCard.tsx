import { ChevronRight, UserRoundX } from "lucide-react";
import { cn } from "../lib/cn";
import { displayName } from "../lib/format";
import type { Role, User } from "../lib/types";
import { Avatar, Badge, RoleBadge } from "./ui";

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
  return (
    <div
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(event) => {
        if (interactive && (event.key === "Enter" || event.key === " ")) onClick?.();
      }}
      className={cn(
        "liquid-card flex items-center gap-3 p-3.5",
        interactive && "cursor-pointer transition hover:border-white/[0.16] active:scale-[0.995]",
        className,
      )}
    >
      <Avatar user={user} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className="truncate text-[13px] font-medium text-white">{displayName(user)}</p>
          {user.is_blocked ? (
            <UserRoundX className="h-3 w-3 shrink-0 text-red-300/70" />
          ) : null}
        </div>
        <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-chrome-500">
          <span className="truncate">
            {subtitle ?? (user.username ? `@${user.username}` : `ID ${user.telegram_id}`)}
          </span>
          {user.referrals_count > 0 ? (
            <>
              <span className="text-chrome-700">·</span>
              <span className="shrink-0">{user.referrals_count} реф.</span>
            </>
          ) : null}
        </div>
      </div>
      {trailing ?? (
        <div className="flex shrink-0 items-center gap-2">
          <RoleBadge role={user.role} />
          {user.is_blocked ? <Badge tone="danger">Блок</Badge> : null}
          {interactive ? <ChevronRight className="h-3.5 w-3.5 text-chrome-600" /> : null}
        </div>
      )}
    </div>
  );
}

export function RoleSelectLabel({ role }: { role: Role }) {
  return <RoleBadge role={role} />;
}
