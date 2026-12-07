import { ArrowRight, Check, Clock3, Loader2 } from "lucide-react";
import { cn } from "../lib/cn";
import { displayName, formatDate, formatMoney, formatPercent } from "../lib/format";
import type { ReferralTransaction } from "../lib/types";
import { Badge, StatusBadge } from "./ui";

export function TransactionCard({
  transaction,
  onToggleStatus,
  toggling,
  showUsers = true,
  className,
}: {
  transaction: ReferralTransaction;
  onToggleStatus?: (next: "PAID" | "PENDING") => void;
  toggling?: boolean;
  showUsers?: boolean;
  className?: string;
}) {
  const nextStatus = transaction.status === "PAID" ? "PENDING" : "PAID";
  return (
    <article className={cn("liquid-card rounded-[18px] p-4", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <p className="stat-value text-[22px] leading-none text-white">
              {formatMoney(transaction.amount)}
            </p>
            <span className="text-[12px] text-chrome-500">
              {formatPercent(transaction.percent)}
            </span>
          </div>
          <p className="mt-1.5 text-[12px] text-chrome-500">
            {formatDate(transaction.created_at)}
            {transaction.commission_amount
              ? ` · комиссия ${formatMoney(transaction.commission_amount)}`
              : ""}
          </p>
        </div>
        <StatusBadge status={transaction.status} />
      </div>

      {showUsers ? (
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-white/[0.05] px-3 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] text-chrome-500">Получатель</p>
            <p className="mt-0.5 truncate text-[14px] text-white">
              {displayName(transaction.user)}
            </p>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-chrome-600" />
          <div className="min-w-0 flex-1 text-right">
            <p className="text-[12px] text-chrome-500">Сделка</p>
            <p className="mt-0.5 truncate text-[14px] text-chrome-200">
              {displayName(transaction.invited_user)}
            </p>
          </div>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge tone="outline" className="font-mono">
            {transaction.deal_code}
          </Badge>
          {transaction.note ? (
            <span className="max-w-[160px] truncate text-[12px] text-chrome-500">
              {transaction.note}
            </span>
          ) : null}
        </div>
        {onToggleStatus ? (
          <button
            type="button"
            onClick={() => onToggleStatus(nextStatus)}
            disabled={toggling}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] px-3 py-1.5 text-[12px] font-medium text-chrome-200 transition active:bg-white/[0.14] disabled:opacity-50"
          >
            {toggling ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : transaction.status === "PAID" ? (
              <Clock3 className="h-3.5 w-3.5" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            {transaction.status === "PAID" ? "В ожидание" : "Выплачено"}
          </button>
        ) : null}
      </div>
    </article>
  );
}
