import { CircleDollarSign, Plus, ReceiptText, Users, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import { TransactionCard } from "../../components/TransactionCard";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  ListSkeleton,
  LoadMore,
  PageHeader,
  SearchInput,
  SectionHeader,
  Segmented,
  Select,
  Sheet,
  TextInput,
  Toggle,
} from "../../components/ui";
import { api, extractErrorMessage } from "../../lib/api";
import {
  displayName,
  formatMoney,
  formatNumber,
  formatPercent,
} from "../../lib/format";
import type { ReferralTransaction, TransactionStatus } from "../../lib/types";
import { useApi, useDebounced } from "../../lib/useApi";
import { usePaged } from "../../lib/usePaged";
import { useToast } from "../../store/ToastContext";

type StatusFilter = "ALL" | TransactionStatus;

const statusOptions: Array<{ value: StatusFilter; label: string }> = [
  { value: "ALL", label: "Все" },
  { value: "PENDING", label: "Ожидают" },
  { value: "PAID", label: "Выплачено" },
];

export function AdminReferrals() {
  const toast = useToast();
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [search, setSearch] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const debouncedSearch = useDebounced(search.trim(), 320);

  const summary = useApi(() => api.referralSummary(), []);
  const settings = useApi(() => api.settings(), []);
  const { items, total, loading, loadingMore, error, hasMore, loadMore, refresh } = usePaged(
    (page) =>
      api.referrals({
        status: status === "ALL" ? undefined : status,
        search: debouncedSearch || undefined,
        page,
        page_size: 20,
      }),
    `${status}|${debouncedSearch}`,
  );

  const percent = settings.data?.referral_percent ?? 10;

  const toggleStatus = async (transaction: ReferralTransaction, next: "PAID" | "PENDING") => {
    setUpdatingId(transaction.id);
    try {
      await api.setTransactionStatus(transaction.id, next);
      toast.success(
        next === "PAID" ? "Выплата отмечена" : "Начисление возвращено в ожидание",
        `${formatMoney(transaction.amount)} · ${transaction.deal_code}`,
      );
      refresh();
      summary.refresh();
    } catch (reason) {
      toast.error("Не удалось обновить статус", extractErrorMessage(reason));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Партнёрская программа"
        title="Рефералы"
        subtitle={`Ставка ${formatPercent(percent)} с каждой сделки`}
        right={
          <Button
            size="sm"
            onClick={() => setSheetOpen(true)}
            icon={<Plus className="h-4 w-4" />}
          >
            Начислить
          </Button>
        }
      />

      {summary.loading && !summary.data ? (
        <div className="grid grid-cols-2 gap-2.5">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="liquid-card h-24 animate-pulse" />
          ))}
        </div>
      ) : summary.data ? (
        <div className="grid grid-cols-2 gap-2.5">
          <SummaryTile
            label="Начислено"
            value={formatMoney(summary.data.total_accrued)}
            hint={`${formatNumber(summary.data.deals)} сделок`}
            icon={CircleDollarSign}
          />
          <SummaryTile
            label="Выплачено"
            value={formatMoney(summary.data.paid_total)}
            hint="закрытые выплаты"
            icon={Wallet}
          />
          <SummaryTile
            label="В ожидании"
            value={formatMoney(summary.data.pending_total)}
            hint="к выплате"
            icon={ReceiptText}
          />
          <SummaryTile
            label="Ставка"
            value={formatPercent(summary.data.percent)}
            hint="максимум 10%"
            icon={Users}
          />
        </div>
      ) : null}

      <Card className="mt-3 flex items-center justify-between gap-3 p-4">
        <div>
          <p className="text-[12.5px] font-medium text-chrome-100">Ручное начисление</p>
          <p className="mt-0.5 text-[10.5px] leading-relaxed text-chrome-600">
            Комиссия считается на сервере по текущей ставке. Сделка защищена от повторного начисления.
          </p>
        </div>
        <Badge tone="outline">{formatPercent(percent)}</Badge>
      </Card>

      <div className="mt-5 space-y-3">
        <SectionHeader
          title="История начислений"
          action={<span className="text-[11px] text-chrome-600">{formatNumber(total)}</span>}
        />
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Поиск по сделке или пользователю"
        />
        <Segmented options={statusOptions} value={status} onChange={setStatus} />
      </div>

      <div className="mt-3 space-y-2.5">
        {loading ? (
          <ListSkeleton rows={3} tall />
        ) : error ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={CircleDollarSign}
            title="Начислений нет"
            description="Создайте первое начисление — выберите менеджера, его приглашённого и сумму сделки."
            action={
              <Button size="sm" onClick={() => setSheetOpen(true)} icon={<Plus className="h-4 w-4" />}>
                Начислить
              </Button>
            }
          />
        ) : (
          <>
            {items.map((transaction) => (
              <TransactionCard
                key={transaction.id}
                transaction={transaction}
                toggling={updatingId === transaction.id}
                onToggleStatus={(next) => void toggleStatus(transaction, next)}
              />
            ))}
            <LoadMore hasMore={hasMore} loading={loadingMore} onClick={loadMore} total={total} />
          </>
        )}
      </div>

      <AccrualSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        percent={percent}
        onDone={() => {
          refresh();
          summary.refresh();
        }}
      />
    </div>
  );
}

function SummaryTile({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string;
  hint: string;
  icon: typeof CircleDollarSign;
}) {
  return (
    <div className="liquid-card p-4">
      <div className="flex items-start justify-between">
        <p className="text-[9.5px] font-medium uppercase tracking-[0.16em] text-chrome-500">{label}</p>
        <Icon className="h-3.5 w-3.5 text-chrome-600" />
      </div>
      <p className="stat-value mt-2.5 text-[20px] leading-none">{value}</p>
      <p className="mt-1.5 text-[10px] text-chrome-600">{hint}</p>
    </div>
  );
}

function AccrualSheet({
  open,
  onClose,
  percent,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  percent: number;
  onDone: () => void;
}) {
  const toast = useToast();
  const [referrerId, setReferrerId] = useState(0);
  const [dealUserId, setDealUserId] = useState(0);
  const [amount, setAmount] = useState("");
  const [dealCode, setDealCode] = useState("");
  const [note, setNote] = useState("");
  const [payoutNow, setPayoutNow] = useState(true);
  const [saving, setSaving] = useState(false);

  const managers = useApi(
    () => (open ? api.users({ role: "MANAGER", page_size: 100 }) : Promise.resolve(null)),
    [open],
  );
  const invited = useApi(
    () => (open && referrerId ? api.userInvited(referrerId) : Promise.resolve([])),
    [open, referrerId],
  );

  const eligible = useMemo(
    () =>
      (invited.data ?? []).filter(
        (user) => user.role === "MANAGER" && user.id !== referrerId && !user.is_blocked,
      ),
    [invited.data, referrerId],
  );

  const referrer = managers.data?.items.find((item) => item.id === referrerId) ?? null;
  const dealUser = eligible.find((item) => item.id === dealUserId) ?? null;
  const numericAmount = Number(amount.replace(",", "."));
  const preview = Number.isFinite(numericAmount) && numericAmount > 0 ? (numericAmount * percent) / 100 : 0;

  const canSubmit =
    referrerId > 0 && dealUserId > 0 && Number.isFinite(numericAmount) && numericAmount > 0 && !saving;

  const reset = () => {
    setReferrerId(0);
    setDealUserId(0);
    setAmount("");
    setDealCode("");
    setNote("");
    setPayoutNow(true);
  };

  const submit = async () => {
    if (!canSubmit) return;
    setSaving(true);
    try {
      const result = await api.accrue({
        referrer_id: referrerId,
        invited_user_id: dealUserId,
        commission_amount: amount.replace(",", "."),
        deal_code: dealCode.trim() || undefined,
        payout_now: payoutNow,
        note: note.trim() || undefined,
      });
      toast.success(
        "Начисление создано",
        `${formatMoney(result.amount)} · ${result.transaction.deal_code} · ${formatPercent(result.percent)}`,
      );
      reset();
      onDone();
      onClose();
    } catch (reason) {
      toast.error("Не удалось начислить", extractErrorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={() => {
        if (!saving) onClose();
      }}
      title="Ручное начисление"
      description={`Ставка ${formatPercent(percent)}. Сумма комиссии рассчитывается на сервере.`}
      footer={
        <Button full size="lg" onClick={() => void submit()} loading={saving} disabled={!canSubmit}>
          {preview > 0 ? `Начислить ${formatMoney(preview)}` : "Начислить"}
        </Button>
      }
    >
      <div className="space-y-4">
        <Field
          label="Кто получает комиссию"
          hint="Только менеджеры с реферальной программой"
        >
          <Select
            value={referrerId || ""}
            onChange={(event) => {
              setReferrerId(Number(event.target.value) || 0);
              setDealUserId(0);
            }}
          >
            <option value="">Выберите менеджера</option>
            {managers.data?.items.map((manager) => (
              <option key={manager.id} value={manager.id}>
                {displayName(manager)} · {manager.referrals_count} реф.
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Приглашённый по сделке"
          hint={
            referrerId
              ? "Показываются менеджеры, привязанные к выбранному рефереру"
              : "Сначала выберите получателя комиссии"
          }
        >
          <Select
            value={dealUserId || ""}
            onChange={(event) => setDealUserId(Number(event.target.value) || 0)}
            disabled={!referrerId || !eligible.length}
          >
            <option value="">
              {!referrerId
                ? "Сначала выберите реферера"
                : eligible.length
                  ? "Выберите приглашённого"
                  : "Нет доступных приглашённых"}
            </option>
            {eligible.map((invitedUser) => (
              <option key={invitedUser.id} value={invitedUser.id}>
                {displayName(invitedUser)} · ID {invitedUser.telegram_id}
              </option>
            ))}
          </Select>
        </Field>

        {referrer && dealUser ? (
          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3 text-[11px] leading-relaxed text-chrome-400">
            <span className="text-chrome-100">{displayName(referrer)}</span> получает комиссию с
            сделки <span className="text-chrome-100">{displayName(dealUser)}</span>.
          </div>
        ) : null}

        <Field label="Сумма сделки, ₽">
          <TextInput
            inputMode="decimal"
            placeholder="Например, 120000"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Код сделки" hint="Опционально">
            <TextInput
              placeholder="Автоматически"
              value={dealCode}
              maxLength={64}
              onChange={(event) => setDealCode(event.target.value)}
            />
          </Field>
          <Field label="Комиссия" hint={`${formatPercent(percent)} от суммы`}>
            <div className="flex h-[46px] items-center rounded-2xl border border-white/[0.08] bg-white/[0.04] px-3">
              <span className="text-[14px] font-semibold text-white">
                {preview > 0 ? formatMoney(preview) : "—"}
              </span>
            </div>
          </Field>
        </div>

        <Field label="Комментарий" hint="Виден в истории начисления">
          <TextInput
            placeholder="Например, лендинг для клиента"
            value={note}
            maxLength={512}
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>

        <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3.5">
          <Toggle
            checked={payoutNow}
            onChange={setPayoutNow}
            label="Сразу выплачено"
            description={
              payoutNow
                ? "Начисление попадёт в выплаченные"
                : "Начисление попадёт в ожидающие выплаты"
            }
          />
        </div>
      </div>
    </Sheet>
  );
}
