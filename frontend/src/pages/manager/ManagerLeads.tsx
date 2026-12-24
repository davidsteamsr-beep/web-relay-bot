import { motion } from "framer-motion";
import {
  Check,
  Handshake,
  Inbox,
  MapPin,
  MessageCircle,
  Phone,
  PhoneMissed,
  PhoneOutgoing,
  UserRound,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Badge,
  EmptyState,
  ErrorState,
  FilterChip,
  ListSkeleton,
  LoadMore,
  PageHeader,
  Segmented,
} from "../../components/ui";
import { NegotiatingToggle } from "../../components/NegotiatingToggle";
import { api, extractErrorMessage } from "../../lib/api";
import { cn } from "../../lib/cn";
import { displayName, formatDate, formatMoney, formatPhone, relativeTime } from "../../lib/format";
import { haptic, startPhoneCall } from "../../lib/telegram";
import type { CallResult, Lead, LeadCounts, LeadStatus } from "../../lib/types";
import { useToast } from "../../store/ToastContext";

const PAGE_SIZE = 20;

type LeadBadgeTone = "warn" | "success" | "danger";

const STATUS_META: Record<
  LeadStatus,
  { label: string; tone: LeadBadgeTone; emptyTitle: string; emptyDescription: string; icon: LucideIcon }
> = {
  REVIEW: {
    label: "На проверке",
    tone: "warn",
    emptyTitle: "Проверять нечего",
    emptyDescription: "Результаты звонков больше не ждут проверки — статус ставится сразу.",
    icon: Inbox,
  },
  ACTIVE: {
    label: "Активные",
    tone: "warn",
    emptyTitle: "Активных лидов нет",
    emptyDescription: "Сюда попадают лиды с демо и с договорённостью перезвонить.",
    icon: Inbox,
  },
  CLOSED: {
    label: "Закрытые",
    tone: "danger",
    emptyTitle: "Закрытых лидов нет",
    emptyDescription: "«Не ответил» и «Отказался» попадают сюда автоматически.",
    icon: XCircle,
  },
  SUCCESS: {
    label: "Успешные",
    tone: "success",
    emptyTitle: "Успешных лидов пока нет",
    emptyDescription: "Успешная сделка переедет в эту категорию после статуса администратора.",
    icon: Handshake,
  },
};

const RESULT_META: Record<CallResult, { label: string; icon: LucideIcon; tone: string }> = {
  NO_ANSWER: {
    label: "Не ответил",
    icon: PhoneMissed,
    tone: "bg-[#ffd60a]/12 text-[#ffd60a]",
  },
  REFUSED: {
    label: "Отказался",
    icon: XCircle,
    tone: "bg-[#ff453a]/12 text-[#ff6961]",
  },
  CALLBACK: {
    label: "Перезвонить",
    icon: PhoneOutgoing,
    tone: "bg-[#0a84ff]/12 text-[#0a84ff]",
  },
  DEMO: {
    label: "Демо",
    icon: Handshake,
    tone: "bg-[#30d158]/12 text-[#30d158]",
  },
};

const STATUS_ORDER: LeadStatus[] = ["ACTIVE", "CLOSED", "SUCCESS"];
const ACTIVE_SUBTABS: Array<{ value: CallResult | null; label: string }> = [
  { value: null, label: "Все" },
  { value: "DEMO", label: "Демо" },
  { value: "CALLBACK", label: "Перезвонить" },
];

function countFor(counts: LeadCounts, status: LeadStatus): number {
  if (status === "ACTIVE") return counts.active;
  if (status === "CLOSED") return counts.closed;
  if (status === "SUCCESS") return counts.success;
  return counts.review;
}

function monogramFor(name: string): string {
  const words = name.replace(/[«»"'()]/g, " ").split(/\s+/).filter(Boolean);
  const letters = words
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("");
  return (letters || name.slice(0, 1) || "Л").toUpperCase();
}

function LeadCard({
  lead,
  index,
  onToggleNegotiating,
  savingNegotiating,
}: {
  lead: Lead;
  index: number;
  onToggleNegotiating: () => void;
  savingNegotiating: boolean;
}) {
  const meta = STATUS_META[lead.status];
  const result = RESULT_META[lead.result];
  const ResultIcon = result.icon;

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index, 6) * 0.04, ease: [0.22, 1, 0.36, 1] }}
      className="liquid-card overflow-hidden p-4"
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] text-[15px] font-semibold tracking-[-0.02em]",
            lead.status === "SUCCESS"
              ? "bg-[#30d158]/12 text-[#30d158] ring-1 ring-[#30d158]/20"
              : lead.status === "CLOSED"
                ? "bg-white/[0.04] text-chrome-500 ring-1 ring-white/[0.06]"
                : "bg-[linear-gradient(180deg,rgba(255,255,255,0.16),rgba(255,255,255,0.04))] text-white ring-1 ring-white/[0.1]",
          )}
        >
          {monogramFor(lead.business_name)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2.5">
            <h2 className="line-clamp-2 min-w-0 text-[16.5px] font-semibold leading-[1.25] tracking-[-0.025em] text-white">
              {lead.business_name}
            </h2>
            <Badge tone={meta.tone} dot className="mt-0.5 shrink-0">
              {lead.status_label || meta.label}
            </Badge>
          </div>
          <p className="mt-1 truncate text-[12px] text-chrome-500">
            {formatDate(lead.created_at)}
            {lead.owner ? <span> · {displayName(lead.owner)}</span> : null}
          </p>
          {lead.niche || lead.negotiating ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {lead.niche ? (
                <span className="max-w-full truncate rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium text-chrome-300">
                  {lead.niche}
                </span>
              ) : null}
              {lead.negotiating ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#30d158]/12 px-2 py-0.5 text-[11px] font-semibold text-[#30d158]">
                  <Check className="h-3 w-3" strokeWidth={3.2} />
                  Переговариваем
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-3.5">
        <button
          type="button"
          onClick={() => {
            haptic("light");
            startPhoneCall(lead.phone);
          }}
          className="flex w-full items-center gap-2 rounded-xl bg-white/[0.05] px-3 py-2.5 text-left transition active:bg-white/[0.09]"
        >
          <Phone className="h-4 w-4 shrink-0 text-chrome-500" strokeWidth={2} />
          <span className="text-[16px] font-semibold tracking-[-0.02em] tabular-nums text-white">
            {formatPhone(lead.phone)}
          </span>
        </button>
      </div>

      <div className="mt-2.5 flex items-start gap-2">
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold",
            result.tone,
          )}
        >
          <ResultIcon className="h-3.5 w-3.5" strokeWidth={2} />
          {lead.result_label || result.label}
        </span>
        {lead.address ? (
          <p className="flex min-w-0 flex-1 items-start gap-1.5 text-[12.5px] leading-snug text-chrome-500">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            <span className="line-clamp-2">{lead.address}</span>
          </p>
        ) : null}
      </div>

      {lead.result === "DEMO" && lead.status === "ACTIVE" ? (
        <div className="mt-3">
          <NegotiatingToggle
            value={lead.negotiating}
            busy={savingNegotiating}
            onToggle={onToggleNegotiating}
          />
        </div>
      ) : null}

      {lead.contact_person || lead.messenger_label ? (
        <div className="mt-3 space-y-1.5 rounded-xl bg-[#1c1c1e] px-3 py-2.5">
          {lead.contact_person ? (
            <p className="flex items-center gap-2 text-[12.5px] text-chrome-300">
              <UserRound className="h-3.5 w-3.5 shrink-0 text-chrome-500" strokeWidth={2} />
              <span className="truncate">{lead.contact_person}</span>
            </p>
          ) : null}
          {lead.messenger_label ? (
            <p className="flex items-center gap-2 text-[12.5px] text-chrome-300">
              <MessageCircle className="h-3.5 w-3.5 shrink-0 text-chrome-500" strokeWidth={2} />
              <span className="truncate">
                {lead.messenger_label}
                {lead.messenger_contact ? ` · ${lead.messenger_contact}` : ""}
              </span>
            </p>
          ) : null}
        </div>
      ) : null}

      {lead.status === "SUCCESS" && lead.deal_amount != null ? (
        <div className="mt-3 rounded-xl bg-[#30d158]/10 px-3 py-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.05em] text-chrome-500">
                Бизнес заплатил
              </p>
              <p className="mt-0.5 truncate text-[16px] font-semibold tabular-nums text-white">
                {formatMoney(lead.deal_amount)}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[11px] font-medium uppercase tracking-[0.05em] text-chrome-500">
                Ваша комиссия {lead.commission_percent}%
              </p>
              <p className="mt-0.5 text-[16px] font-semibold tabular-nums text-[#30d158]">
                {formatMoney(lead.commission_amount)}
              </p>
            </div>
          </div>
          {lead.deal_comment ? (
            <p className="mt-2 whitespace-pre-line text-[12px] leading-snug text-chrome-400">
              {lead.deal_comment}
            </p>
          ) : null}
        </div>
      ) : null}

      {lead.note ? (
        <p className="mt-3 line-clamp-3 whitespace-pre-line text-[13px] leading-relaxed text-chrome-400">
          {lead.note}
        </p>
      ) : null}

      <div className="hairline-dotted mt-3.5" />
      <p className="mt-2.5 truncate text-[11.5px] text-chrome-600">
        {lead.status_changed_at
          ? `Статус обновлён ${relativeTime(lead.status_changed_at)}`
          : `Создан ${relativeTime(lead.created_at)}`}
      </p>
    </motion.article>
  );
}

export function ManagerLeads() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawStatus = searchParams.get("status");
  const status: LeadStatus =
    rawStatus === "CLOSED" || rawStatus === "SUCCESS" ? rawStatus : "ACTIVE";
  const setStatus = (next: LeadStatus) => {
    setSearchParams(next === "ACTIVE" ? {} : { status: next }, { replace: true });
  };
  const rawResult = searchParams.get("result");
  const resultFilter: CallResult | null =
    status === "ACTIVE" && (rawResult === "DEMO" || rawResult === "CALLBACK")
      ? rawResult
      : null;
  const setResultFilter = (next: CallResult | null) => {
    const params = new URLSearchParams(searchParams);
    if (next) params.set("result", next);
    else params.delete("result");
    setSearchParams(params, { replace: true });
  };
  const [items, setItems] = useState<Lead[]>([]);
  const [counts, setCounts] = useState<LeadCounts>({
    review: 0,
    active: 0,
    closed: 0,
    success: 0,
    active_demo: 0,
    active_callback: 0,
  });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [negotiatingId, setNegotiatingId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .leads({ status, result: resultFilter ?? undefined, page: 1, page_size: PAGE_SIZE })
      .then((response) => {
        if (cancelled) return;
        setItems(response.items);
        setCounts(response.counts);
        setTotal(response.total);
        setPage(1);
      })
      .catch((reason) => {
        if (!cancelled) setError(extractErrorMessage(reason));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [status, resultFilter, reload]);

  const loadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const response = await api.leads({
        status,
        result: resultFilter ?? undefined,
        page: nextPage,
        page_size: PAGE_SIZE,
      });
      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        return [...prev, ...response.items.filter((item) => !seen.has(item.id))];
      });
      setCounts(response.counts);
      setTotal(response.total);
      setPage(nextPage);
    } catch (reason) {
      setError(extractErrorMessage(reason));
    } finally {
      setLoadingMore(false);
    }
  };

  const toggleNegotiating = async (lead: Lead) => {
    if (negotiatingId !== null) return;
    const next = !lead.negotiating;
    setNegotiatingId(lead.id);
    setItems((prev) =>
      prev.map((item) => (item.id === lead.id ? { ...item, negotiating: next } : item)),
    );
    try {
      const updated = await api.setLeadNegotiating(lead.id, next);
      setItems((prev) =>
        prev.map((item) =>
          item.id === lead.id ? { ...item, negotiating: updated.negotiating } : item,
        ),
      );
      haptic("success");
    } catch (reason) {
      setItems((prev) =>
        prev.map((item) =>
          item.id === lead.id ? { ...item, negotiating: lead.negotiating } : item,
        ),
      );
      toast.error("Не удалось сохранить отметку", extractErrorMessage(reason));
    } finally {
      setNegotiatingId(null);
    }
  };

  const meta = STATUS_META[status];
  const hasMore = items.length < total;
  const emptyTitle =
    status === "ACTIVE" && resultFilter === "DEMO"
      ? "Демо-лидов нет"
      : status === "ACTIVE" && resultFilter === "CALLBACK"
        ? "Перезвонить некому"
        : meta.emptyTitle;
  const emptyDescription =
    status === "ACTIVE" && resultFilter === "DEMO"
      ? "Здесь появятся лиды, где клиент согласился на демонстрацию."
      : status === "ACTIVE" && resultFilter === "CALLBACK"
        ? "Здесь появятся лиды, где клиент просил связаться позже."
        : meta.emptyDescription;

  return (
    <div>
      <PageHeader title="Мои лиды" subtitle="Демо и перезвоны в работе, закрытые — сразу" />

      <Segmented
        options={STATUS_ORDER.map((value) => ({
          value,
          label: STATUS_META[value].label,
          count: countFor(counts, value),
        }))}
        value={status}
        onChange={setStatus}
      />

      {status === "ACTIVE" ? (
        <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto">
          {ACTIVE_SUBTABS.map((tab) => (
            <FilterChip
              key={tab.value ?? "ALL"}
              active={resultFilter === tab.value}
              onClick={() => setResultFilter(tab.value)}
            >
              {tab.label}
              {tab.value === "DEMO"
                ? ` · ${counts.active_demo}`
                : tab.value === "CALLBACK"
                  ? ` · ${counts.active_callback}`
                  : ""}
            </FilterChip>
          ))}
        </div>
      ) : null}

      <p className="mt-3 px-1 text-[12px] leading-snug text-chrome-500">
        Статус ставится автоматически: «не ответил» и «отказался» — в закрытые, «демо» и
        «перезвонить» — в активные. Администратор может поправить категорию.
      </p>

      <div className="mt-4 space-y-2.5">
        {loading ? (
          <ListSkeleton rows={3} tall />
        ) : error && items.length === 0 ? (
          <ErrorState message={error} onRetry={() => setReload((value) => value + 1)} />
        ) : items.length === 0 ? (
          <EmptyState icon={meta.icon} title={emptyTitle} description={emptyDescription} />
        ) : (
          <>
            {items.map((lead, index) => (
              <LeadCard
                key={lead.id}
                lead={lead}
                index={index}
                onToggleNegotiating={() => void toggleNegotiating(lead)}
                savingNegotiating={negotiatingId === lead.id}
              />
            ))}
            {error ? (
              <p className="px-2 py-1 text-center text-[12px] text-[#ff6961]">{error}</p>
            ) : null}
            <LoadMore
              hasMore={hasMore}
              loading={loadingMore}
              onClick={() => void loadMore()}
              total={total}
            />
          </>
        )}
      </div>
    </div>
  );
}
