import {
  Activity,
  Ban,
  CircleDollarSign,
  Images,
  KeyRound,
  MousePointerClick,
  Play,
  Settings2,
  ShieldCheck,
  Trash2,
  UserPlus,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { cn } from "../lib/cn";
import { formatMoney, relativeTime, displayName } from "../lib/format";
import type { ActivityItem } from "../lib/types";

const icons: Record<string, LucideIcon> = {
  LOGIN: KeyRound,
  BOT_START: Play,
  USER_CREATED: UserPlus,
  ROLE_CHANGED: ShieldCheck,
  USER_BLOCKED: Ban,
  USER_UNBLOCKED: ShieldCheck,
  USER_DELETED: Trash2,
  PUBLICATION_CREATED: Images,
  REFERRAL_ACCRUED: CircleDollarSign,
  REFERRAL_PAID: Wallet,
  REFERRAL_CLICK: MousePointerClick,
  REFERRAL_ATTACHED: UserPlus,
  SETTINGS_UPDATED: Settings2,
  ADMIN_GRANTED: ShieldCheck,
};

function describe(item: ActivityItem): string | null {
  const details = item.details ?? {};
  switch (item.action_type) {
    case "ROLE_CHANGED": {
      const from = details.from ? String(details.from) : "";
      const to = details.to ? String(details.to) : "";
      if (from && to) return `${from} → ${to}`;
      return to || null;
    }
    case "REFERRAL_ACCRUED": {
      const amount = Number(details.amount ?? 0);
      const percent = Number(details.percent ?? 0);
      const deal = details.deal_code ? ` · ${details.deal_code}` : "";
      return `${formatMoney(amount)} (${percent}%)${deal}`;
    }
    case "REFERRAL_PAID": {
      return `${formatMoney(Number(details.amount ?? 0))}${details.deal_code ? ` · ${details.deal_code}` : ""}`;
    }
    case "REFERRAL_CLICK": {
      return details.telegram_id ? `ID ${details.telegram_id}` : null;
    }
    case "SETTINGS_UPDATED": {
      return details.new !== undefined ? `${details.old}% → ${details.new}%` : null;
    }
    case "LOGIN": {
      return details.method === "dev" ? "dev-вход" : "Telegram";
    }
    case "PUBLICATION_CREATED": {
      return details.media_type ? String(details.media_type) : null;
    }
    case "USER_DELETED": {
      return details.username ? `@${details.username}` : null;
    }
    case "USER_BLOCKED":
    case "USER_UNBLOCKED": {
      return details.telegram_id ? `ID ${details.telegram_id}` : null;
    }
    default:
      return null;
  }
}

export function ActivityFeed({
  items,
  showUser = true,
  className,
}: {
  items: ActivityItem[];
  showUser?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("overflow-hidden rounded-[18px] bg-[#1c1c1e]", className)}>
      {items.map((item) => {
        const Icon = icons[item.action_type] ?? Activity;
        const description = describe(item);
        return (
          <div
            key={item.id}
            className="flex items-start gap-3 border-b border-white/[0.06] px-4 py-3 last:border-b-0"
          >
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.07]">
              <Icon className="h-4 w-4 text-chrome-300" strokeWidth={1.8} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className="truncate text-[14px] font-medium text-white">{item.action_title}</p>
                <span className="shrink-0 text-[12px] text-chrome-500">{relativeTime(item.created_at)}</span>
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-chrome-500">
                {showUser && item.user ? (
                  <>
                    <span className="truncate">{displayName(item.user)}</span>
                    {description ? <span className="text-chrome-600">·</span> : null}
                  </>
                ) : null}
                {description ? <span className="truncate text-chrome-400">{description}</span> : null}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
