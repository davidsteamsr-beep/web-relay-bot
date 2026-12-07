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
    <article className={cn("liquid-card p-4", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <p className="stat-value text-[22px] leading-none text-white">
              {formatMoney(transaction.amount)}
            </p>
            <span className="inline-flex items-center gap-0.5 text-[10.5px] text-chrome-500">
              {formatPercent(transaction.percent)}
            </span>
          </div>
          <p className="mt-1.5 text-[10.5px] text-chrome-600">
            комиссия {formatMoney(transaction.commission_amount)} · {formatDate(transaction.created_at)}
          </p>
        </div>
        <StatusBadge status={transaction.status} />
      </div>

      {showUsers ? (
        <div className="mt-3.5 flex items-center gap-2 rounded-2xl border border-white/[0.05] bg-white/[0.015] px-3 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-[9px] uppercase tracking-[0.14em] text-chrome-600">Получатель</p>
            <p className="mt-0.5 truncate text-[11.5px] text-chrome-200">
              {displayName(transaction.user)}
            </p>
          </div>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-chrome-600" />
          <div className="min-w-0 flex-1 text-right">
            <p className="text-[9px] uppercase tracking-[0.14em] text-chrome-600">Сделка</p>
            <p className="mt-0.5 truncate text-[11.5px] text-chrome-300">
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
            <span className="max-w-[160px] truncate text-[10.5px] text-chrome-600">{transaction.note}</span>
          ) : null}
        </div>
        {onToggleStatus ? (
          <button
            type="button"
            onClick={() => onToggleStatus(nextStatus)}
            disabled={toggling}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.03] px-2.5 py-1.5 text-[10px] font-medium text-chrome-300 transition hover:border-white/25 hover:text-white disabled:opacity-50"
          >
            {toggling ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : transaction.status === "PAID" ? (
              <Clock3 className="h-3 w-3" />
            ) : (
              <Check className="h-3 w-3" />
            )}
            {transaction.status === "PAID" ? "Вернуть в ожидание" : "Отметить выплату"}
          </button>
        ) : null}
      </div>
    </article>
  );
}
