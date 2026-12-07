import { Wallet } from "lucide-react";
import { useState } from "react";
import { TransactionCard } from "../../components/TransactionCard";
import {
  EmptyState,
  ErrorState,
  ListSkeleton,
  LoadMore,
  PageHeader,
  Segmented,
} from "../../components/ui";
import { api } from "../../lib/api";
import { formatMoney, formatNumber } from "../../lib/format";
import type { TransactionStatus } from "../../lib/types";
import { usePaged } from "../../lib/usePaged";

type StatusFilter = "ALL" | TransactionStatus;

const options: Array<{ value: StatusFilter; label: string }> = [
  { value: "ALL", label: "Все" },
  { value: "PENDING", label: "Ожидают" },
  { value: "PAID", label: "Выплачено" },
];

export function ManagerEarnings() {
  const [status, setStatus] = useState<StatusFilter>("ALL");

  const { items, total, loading, loadingMore, error, hasMore, loadMore, refresh } = usePaged(
    (page) =>
      api.myTransactions(page, 20, status === "ALL" ? undefined : status),
    `earnings|${status}`,
  );

  const loadedTotal = items.reduce((sum, item) => sum + Number(item.amount), 0);

  return (
    <div>
      <PageHeader
        eyebrow="Выплаты"
        title="Начисления"
        subtitle="Комиссии по сделкам приглашённых менеджеров"
        right={
          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[11px] font-medium text-chrome-300">
            {formatMoney(loadedTotal)}
          </span>
        }
      />

      <Segmented
        options={options.map((option) => ({
          ...option,
          count: option.value === "ALL" ? total : undefined,
        }))}
        value={status}
        onChange={setStatus}
        className="mb-4"
      />

      <div className="space-y-2.5">
        {loading ? (
          <ListSkeleton rows={4} tall />
        ) : error ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title={status === "ALL" ? "Начислений пока нет" : "Нет записей с этим статусом"}
            description={
              status === "ALL"
                ? "Как только приглашённый менеджер закроет сделку, комиссия появится здесь."
                : "Переключите фильтр, чтобы увидеть остальные начисления."
            }
          />
        ) : (
          <>
            {items.map((transaction) => (
              <TransactionCard key={transaction.id} transaction={transaction} showUsers />
            ))}
            <LoadMore hasMore={hasMore} loading={loadingMore} onClick={loadMore} total={total} />
            <p className="text-center text-[10px] text-chrome-700">
              Показано {formatNumber(items.length)} из {formatNumber(total)}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
