import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Handshake,
  Inbox,
  MapPin,
  MessageCircle,
  Phone,
  PhoneMissed,
  Target,
  UserRound,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Badge,
  EmptyState,
  ErrorState,
  FilterChip,
  ListSkeleton,
  LoadMore,
  PageHeader,
  SectionHeader,
  Segmented,
} from "../../components/ui";
import { api, extractErrorMessage } from "../../lib/api";
import { cn } from "../../lib/cn";
import {
  displayName,
  formatDate,
  formatPhone,
  relativeTime,
  truncate,
} from "../../lib/format";
import { haptic, openExternalLink } from "../../lib/telegram";
import type { CallResult, Lead, LeadCounts, LeadStatus, UserBrief } from "../../lib/types";
import { useToast } from "../../store/ToastContext";

const PAGE_SIZE = 20;
const STATUSES: Array<LeadStatus | "ALL"> = ["ALL", "REVIEW", "ACTIVE", "CLOSED", "SUCCESS"];

type Tone = "warn" | "success" | "danger" | "neutral";

const STATUS_META: Record<LeadStatus, { label: string; short: string; tone: Tone }> = {
  REVIEW: { label: "На проверке", short: "Проверка", tone: "warn" },
  ACTIVE: { label: "Активный", short: "Активные", tone: "neutral" },
  CLOSED: { label: "Закрытый", short: "Закрытые", tone: "danger" },
  SUCCESS: { label: "Успешный", short: "Успешные", tone: "success" },
};

const RESULT_META: Record<CallResult, { label: string; icon: LucideIcon }> = {
  NO_ANSWER: { label: "Не ответил", icon: PhoneMissed },
  REFUSED: { label: "Отказался", icon: XCircle },
  DEMO: { label: "Согласился на демо", icon: Handshake },
};

const ASSIGNABLE: LeadStatus[] = ["ACTIVE", "CLOSED", "SUCCESS"];

function statusCount(counts: LeadCounts, status: LeadStatus | "ALL"): number {
  if (status === "ALL") return counts.review + counts.active + counts.closed + counts.success;
  if (status === "REVIEW") return counts.review;
  if (status === "ACTIVE") return counts.active;
  if (status === "CLOSED") return counts.closed;
  return counts.success;
}

function monogramFor(name: string): string {
  const words = name.replace(/[«»"'()]/g, " ").split(/\s+/).filter(Boolean);
  const letters = words
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("");
  return (letters || name.slice(0, 1) || "Л").toUpperCase();
}

function LeadRow({
  lead,
  expanded,
  onToggle,
  onChangeStatus,
  savingStatus,
}: {
  lead: Lead;
  expanded: boolean;
  onToggle: () => void;
  onChangeStatus: (status: LeadStatus) => void;
  savingStatus: LeadStatus | null;
}) {
  const meta = STATUS_META[lead.status];
  const result = RESULT_META[lead.result];
  const ResultIcon = result.icon;

  return (
    <div className="liquid-card overflow-hidden">
      <button
        type="button"
        onClick={() => {
          haptic("light");
          onToggle();
        }}
        className="flex w-full items-center gap-3 p-4 text-left transition active:bg-white/[0.03]"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-[16.5px] font-semibold tracking-[-0.02em] text-white">
              {lead.business_name}
            </p>
            <Badge tone={meta.tone} dot className="shrink-0">
              {meta.label}
            </Badge>
          </div>
          <p className="mt-1 truncate text-[12.5px] text-chrome-500">
            {lead.owner ? displayName(lead.owner) : "Менеджер неизвестен"}
            <span className="px-1 text-chrome-800">·</span>
            {relativeTime(lead.created_at)}
          </p>
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-chrome-600 transition duration-200",
            expanded && "rotate-180",
          )}
        />
      </button>

      <AnimatePresence initial={false}>
        {expanded ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="hairline mx-4" />
            <div className="space-y-3 p-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    openExternalLink(`tel:${lead.phone.replace(/[^\d+]/g, "")}`)
                  }
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-white/[0.05] px-3 py-2.5 text-left transition active:bg-white/[0.09]"
                >
                  <Phone className="h-4 w-4 shrink-0 text-chrome-500" strokeWidth={2} />
                  <span className="truncate text-[16px] font-semibold tracking-[-0.02em] tabular-nums text-white">
                    {formatPhone(lead.phone)}
                  </span>
                </button>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 py-1.5 text-[11.5px] font-medium text-chrome-300">
                  <ResultIcon className="h-3.5 w-3.5" strokeWidth={2} />
                  {result.label}
                </span>
              </div>

              {lead.address ? (
                <p className="flex items-start gap-1.5 text-[12.5px] leading-snug text-chrome-400">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                  <span>{lead.address}</span>
                </p>
              ) : null}

              {lead.contact_person ? (
                <p className="flex items-start gap-1.5 text-[12.5px] leading-snug text-chrome-400">
                  <UserRound className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                  <span>ЛПР: {lead.contact_person}</span>
                </p>
              ) : null}

              {lead.messenger_label ? (
                <p className="flex items-start gap-1.5 text-[12.5px] leading-snug text-chrome-400">
                  <MessageCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                  <span>
                    {lead.messenger_label}
                    {lead.messenger_contact ? ` · ${lead.messenger_contact}` : ""}
                  </span>
                </p>
              ) : null}

              {lead.note ? (
                <p className="whitespace-pre-line rounded-xl bg-[#1c1c1e] px-3 py-2.5 text-[12.5px] leading-relaxed text-chrome-300">
                  {truncate(lead.note, 600)}
                </p>
              ) : null}

              <p className="text-[11.5px] text-chrome-600">
                {formatDate(lead.created_at)}
                {lead.status_changed_at
                  ? ` · статус ${relativeTime(lead.status_changed_at)}`
                  : ""}
              </p>

              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-chrome-600">
                  Статус лида
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {ASSIGNABLE.map((status) => {
                    const active = lead.status === status;
                    const saving = savingStatus === status;
                    return (
                      <button
                        key={status}
                        type="button"
                        disabled={savingStatus !== null}
                        onClick={() => onChangeStatus(status)}
                        className={cn(
                          "rounded-xl px-2 py-2.5 text-[12.5px] font-semibold transition active:scale-[0.98] disabled:opacity-60",
                          active
                            ? status === "SUCCESS"
                              ? "bg-[#30d158] text-black"
                              : status === "CLOSED"
                                ? "bg-[#ff453a] text-white"
                                : "bg-white text-black"
                            : "bg-white/[0.06] text-chrome-300 hover:bg-white/[0.1]",
                        )}
                      >
                        {saving ? "…" : STATUS_META[status].label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export function AdminLeads() {
  const toast = useToast();
  const [status, setStatus] = useState<LeadStatus | "ALL">("REVIEW");
  const [managerId, setManagerId] = useState<number | null>(null);
  const [managers, setManagers] = useState<UserBrief[]>([]);
  const [items, setItems] = useState<Lead[]>([]);
  const [counts, setCounts] = useState<LeadCounts>({
    review: 0,
    active: 0,
    closed: 0,
    success: 0,
  });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [saving, setSaving] = useState<{ leadId: number; status: LeadStatus } | null>(null);

  useEffect(() => {
    api
      .leadManagers()
      .then(setManagers)
      .catch(() => setManagers([]));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .leads({
        status: status === "ALL" ? undefined : status,
        owner_id: managerId ?? undefined,
        page: 1,
        page_size: PAGE_SIZE,
      })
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
  }, [status, managerId, reload]);

  const loadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const response = await api.leads({
        status: status === "ALL" ? undefined : status,
        owner_id: managerId ?? undefined,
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

  const changeStatus = async (lead: Lead, next: LeadStatus) => {
    if (lead.status === next || saving) return;
    setSaving({ leadId: lead.id, status: next });
    try {
      const updated = await api.setLeadStatus(lead.id, next);
      haptic("success");
      toast.success("Статус обновлён", `${updated.business_name} — ${updated.status_label}`);
      setReload((value) => value + 1);
    } catch (reason) {
      toast.error("Не удалось сменить статус", extractErrorMessage(reason));
    } finally {
      setSaving(null);
    }
  };

  const emptyMeta = useMemo(() => {
    if (status === "REVIEW") {
      return {
        title: "Проверять нечего",
        description: "Результаты звонков менеджеров появятся здесь — поставьте статус вручную.",
      };
    }
    if (status === "ALL") {
      return {
        title: "Лидов пока нет",
        description: "Менеджеры создают лиды после звонков по базе.",
      };
    }
    return {
      title: `${STATUS_META[status].short}: пусто`,
      description: "Здесь появятся лиды, которым вы поставите этот статус.",
    };
  }, [status]);

  const hasMore = items.length < total;

  return (
    <div>
      <PageHeader
        title="Лиды"
        subtitle="Проверка звонков и статусы"
        right={
          <span className="rounded-full bg-white/[0.08] px-3 py-1.5 text-[12px] font-semibold text-chrome-300">
            {statusCount(counts, "ALL")}
          </span>
        }
      />

      <Segmented
        options={STATUSES.map((value) => ({
          value,
          label: value === "ALL" ? "Все" : STATUS_META[value].short,
          count: statusCount(counts, value),
        }))}
        value={status}
        onChange={setStatus}
      />

      <section className="mt-4">
        <SectionHeader
          title="Менеджер"
          action={
            managerId !== null ? (
              <button
                type="button"
                onClick={() => setManagerId(null)}
                className="text-[12px] font-medium text-chrome-500 transition active:text-white"
              >
                Сбросить
              </button>
            ) : undefined
          }
        />
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
          <FilterChip active={managerId === null} onClick={() => setManagerId(null)}>
            Все
          </FilterChip>
          {managers.map((manager) => (
            <FilterChip
              key={manager.id}
              active={managerId === manager.id}
              onClick={() => setManagerId(manager.id)}
            >
              {displayName(manager)}
            </FilterChip>
          ))}
        </div>
      </section>

      <div className="mt-4 space-y-2.5">
        {loading ? (
          <ListSkeleton rows={4} tall />
        ) : error && items.length === 0 ? (
          <ErrorState message={error} onRetry={() => setReload((value) => value + 1)} />
        ) : items.length === 0 ? (
          <EmptyState icon={Target} title={emptyMeta.title} description={emptyMeta.description} />
        ) : (
          <>
            {items.map((lead) => (
              <LeadRow
                key={lead.id}
                lead={lead}
                expanded={expandedId === lead.id}
                onToggle={() => setExpandedId((current) => (current === lead.id ? null : lead.id))}
                onChangeStatus={(next) => void changeStatus(lead, next)}
                savingStatus={saving?.leadId === lead.id ? saving.status : null}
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
