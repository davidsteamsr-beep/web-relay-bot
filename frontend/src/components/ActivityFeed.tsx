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
    <div className={cn("space-y-2", className)}>
      {items.map((item, index) => {
        const Icon = icons[item.action_type] ?? Activity;
        const description = describe(item);
        return (
          <div
            key={item.id}
            className="flex items-start gap-3 rounded-2xl border border-white/[0.05] bg-white/[0.015] px-3.5 py-3"
            style={{ animationDelay: `${index * 30}ms` }}
          >
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.07] bg-gradient-to-b from-white/[0.07] to-transparent">
              <Icon className="h-3.5 w-3.5 text-chrome-400" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className="truncate text-[12.5px] font-medium text-chrome-100">{item.action_title}</p>
                <span className="shrink-0 text-[10px] text-chrome-600">{relativeTime(item.created_at)}</span>
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-chrome-500">
                {showUser && item.user ? (
                  <>
                    <span className="truncate">{displayName(item.user)}</span>
                    {description ? <span className="text-chrome-700">·</span> : null}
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
