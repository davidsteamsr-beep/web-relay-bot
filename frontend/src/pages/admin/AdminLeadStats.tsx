import { AnimatePresence, motion } from "framer-motion";
import {
  BadgeCheck,
  ChevronDown,
  Handshake,
  PhoneMissed,
  PhoneOutgoing,
  Target,
  TrendingUp,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Field,
  ListSkeleton,
  PageHeader,
  SectionHeader,
  Segmented,
  Sheet,
  TextInput,
} from "../../components/ui";
import { api, extractErrorMessage } from "../../lib/api";
import { cn } from "../../lib/cn";
import { displayName, formatMoney, formatNumber, formatPhone, plural, relativeTime } from "../../lib/format";
import { haptic } from "../../lib/telegram";
import type {
  CallResult,
  Lead,
  LeadPeriod,
  LeadStatus,
  ManagerLeadStats,
} from "../../lib/types";
import { useApi } from "../../lib/useApi";
import { useToast } from "../../store/ToastContext";

const PERIODS: Array<{ value: LeadPeriod; label: string }> = [
  { value: "week", label: "7 дней" },
  { value: "month", label: "30 дней" },
  { value: "all", label: "Всё время" },
];

const STATUS_META: Record<LeadStatus, { label: string; tone: "warn" | "success" | "danger" | "neutral" }> = {
  REVIEW: { label: "На проверке", tone: "warn" },
  ACTIVE: { label: "Активный", tone: "neutral" },
  CLOSED: { label: "Закрытый", tone: "danger" },
  SUCCESS: { label: "Успешный", tone: "success" },
};

const RESULT_META: Record<CallResult, { label: string; icon: LucideIcon }> = {
  NO_ANSWER: { label: "Не ответил", icon: PhoneMissed },
  REFUSED: { label: "Отказался", icon: XCircle },
  CALLBACK: { label: "Перезвонить", icon: PhoneOutgoing },
  DEMO: { label: "Демо", icon: Handshake },
};

function parseIntOrNull(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
}

function planText(calls: number, demos: number, successes: number): string {
  return `${plural(calls, "звонок", "звонка", "звонков")} · ${formatNumber(demos)} демо · ${plural(successes, "успешный", "успешных", "успешных")}`;
}

function PlanSheet({
  stats,
  onClose,
  onSaved,
}: {
  stats: ManagerLeadStats | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [calls, setCalls] = useState("");
  const [demos, setDemos] = useState("");
  const [successes, setSuccesses] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!stats) return;
    setCalls(stats.plan.calls_override == null ? "" : String(stats.plan.calls_override));
    setDemos(stats.plan.demos_override == null ? "" : String(stats.plan.demos_override));
    setSuccesses(
      stats.plan.successes_override == null ? "" : String(stats.plan.successes_override),
    );
  }, [stats?.manager.id, stats?.plan.calls_override, stats?.plan.demos_override, stats?.plan.successes_override]);

  if (!stats) return null;

  const save = async (clear = false) => {
    setSaving(true);
    try {
      await api.setManagerPlan(stats.manager.id, {
        calls: clear ? null : parseIntOrNull(calls),
        demos: clear ? null : parseIntOrNull(demos),
        successes: clear ? null : parseIntOrNull(successes),
      });
      haptic("success");
      toast.success(clear ? "План сброшен на авто" : "План сохранён", displayName(stats.manager));
      onSaved();
      onClose();
    } catch (reason) {
      toast.error("Не удалось сохранить план", extractErrorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open
      onClose={() => {
        if (!saving) onClose();
      }}
      title="План на день"
      description={`${displayName(stats.manager)} · можно переопределить авто-нормы`}
      footer={
        <div className="flex gap-2">
          <Button variant="ghost" full disabled={saving || !stats.plan.is_custom} onClick={() => void save(true)}>
            Авто
          </Button>
          <Button full loading={saving} onClick={() => void save(false)}>
            Сохранить
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="rounded-2xl bg-white/[0.04] px-4 py-3 text-[12.5px] leading-snug text-chrome-400">
          Авто-план: {planText(stats.plan.calls_auto, stats.plan.demos_auto, stats.plan.successes_auto)}. Пустое поле — авто.
        </div>
        <Field label="Звонки" hint={`Сейчас авто: ${stats.plan.calls_auto}`}>
          <TextInput
            inputMode="numeric"
            value={calls}
            onChange={(event) => setCalls(event.target.value)}
            placeholder={String(stats.plan.calls_auto)}
          />
        </Field>
        <Field label="Демо" hint={`Сейчас авто: ${stats.plan.demos_auto}`}>
          <TextInput
            inputMode="numeric"
            value={demos}
            onChange={(event) => setDemos(event.target.value)}
            placeholder={String(stats.plan.demos_auto)}
          />
        </Field>
        <Field label="Успешные" hint={`Сейчас авто: ${stats.plan.successes_auto}`}>
          <TextInput
            inputMode="numeric"
            value={successes}
            onChange={(event) => setSuccesses(event.target.value)}
            placeholder={String(stats.plan.successes_auto)}
          />
        </Field>
      </div>
    </Sheet>
  );
}

function LeadMiniRow({ lead }: { lead: Lead }) {
  const result = RESULT_META[lead.result];
  const ResultIcon = result.icon;
  const status = STATUS_META[lead.status];
  return (
    <div className="flex items-center gap-3 rounded-xl bg-black/20 px-3 py-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.06]">
        <ResultIcon className="h-3.5 w-3.5 text-chrome-300" strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-medium text-white">{lead.business_name}</p>
        <p className="mt-0.5 truncate text-[11.5px] text-chrome-500">
          {formatPhone(lead.phone)} · {relativeTime(lead.created_at)}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <Badge tone={status.tone} className="text-[10px]">
          {status.label}
        </Badge>
        {lead.status === "SUCCESS" && lead.deal_amount != null ? (
          <p className="mt-1 text-[11.5px] font-semibold tabular-nums text-[#e1e1e1]">
            {formatMoney(lead.deal_amount)}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function ManagerRow({
  metric,
  stats,
  period,
  index,
  expanded,
  onToggle,
  onEditPlan,
}: {
  metric: "points" | "calls" | "success";
  stats: ManagerLeadStats;
  period: LeadPeriod;
  index: number;
  expanded: boolean;
  onToggle: () => void;
  onEditPlan: () => void;
}) {
  const [items, setItems] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setItems([]);
    setError(null);
  }, [period, stats.manager.id]);

  useEffect(() => {
    if (!expanded || items.length) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .leads({ owner_id: stats.manager.id, period, page_size: 50 })
      .then((response) => {
        if (!cancelled) setItems(response.items);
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
  }, [expanded, items.length, period, stats.manager.id]);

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
        <span
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums",
            index === 0
              ? "bg-[#e1e1e1] text-black"
              : index < 3
                ? "bg-white/[0.12] text-white"
                : "bg-white/[0.05] text-chrome-500",
          )}
        >
          {index + 1}
        </span>
        <Avatar user={stats.manager} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold tracking-[-0.015em] text-white">
            {displayName(stats.manager)}
          </p>
          <p className="mt-0.5 truncate text-[12px] text-chrome-500">
            {plural(stats.calls, "звонок", "звонка", "звонков")} ·{" "}
            {formatNumber(stats.demos)} демо ·{" "}
            {plural(stats.callbacks, "перезвон", "перезвона", "перезвонов")}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[15px] font-semibold tabular-nums text-white">
            {stats[metric].toLocaleString("ru-RU")}
          </p>
          <p className="mt-0.5 text-[11.5px] text-chrome-500">{metric === "calls" ? "звонки" : metric === "points" ? "очки" : "сделки"}</p>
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
              <div className="grid grid-cols-2 gap-2">
                <StatBlock label="Сумма сделок" value={formatMoney(stats.deal_amount)} />
                <StatBlock label="Комиссия" value={formatMoney(stats.commission)} green />
                <StatBlock label="Очки" value={formatNumber(stats.points)} />
                <StatBlock label="Последний звонок" value={stats.last_lead_at ? relativeTime(stats.last_lead_at) : "—"} />
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-3 py-2.5">
                <p className="text-[12px] leading-snug text-chrome-400">
                  План: {planText(stats.plan.calls, stats.plan.demos, stats.plan.successes)}
                  {stats.plan.is_custom ? " · вручную" : " · авто"}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    haptic("light");
                    onEditPlan();
                  }}
                  className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[12px] font-semibold text-black transition active:scale-95"
                >
                  План
                </button>
              </div>

              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-chrome-600">
                  Кому звонил
                </p>
                {loading ? (
                  <div className="space-y-2">
                    <div className="h-12 animate-pulse rounded-xl bg-white/[0.03]" />
                    <div className="h-12 animate-pulse rounded-xl bg-white/[0.03]" />
                  </div>
                ) : error ? (
                  <p className="text-[12px] text-[#e1e1e1]">{error}</p>
                ) : items.length === 0 ? (
                  <p className="rounded-xl bg-black/20 px-3 py-3 text-[12.5px] leading-snug text-chrome-500">
                    За этот период звонков не было.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {items.map((lead) => (
                      <LeadMiniRow key={lead.id} lead={lead} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function StatBlock({ label, value, green }: { label: string; value: string; green?: boolean }) {
  return (
    <div className="rounded-xl bg-white/[0.04] px-3 py-2.5">
      <p className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-chrome-600">{label}</p>
      <p className={cn("mt-1 text-[16px] font-semibold tabular-nums", green ? "text-[#e1e1e1]" : "text-white")}>
        {value}
      </p>
    </div>
  );
}

export function AdminLeadStats() {
  const [metric, setMetric] = useState<"points" | "calls" | "success">("points");
  const [period, setPeriod] = useState<LeadPeriod>("week");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [planStats, setPlanStats] = useState<ManagerLeadStats | null>(null);
  const { data, loading, error, refresh } = useApi(() => api.leadStats(period), [period]);

  const best = useMemo(() => data?.managers[0] ?? null, [data]);
  const totalManagers = data?.managers.length ?? 0;

  return (
    <div>
      <PageHeader
        title="Статистика лидов"
        subtitle="Кто звонил, кому и на какую сумму"
        right={
          totalManagers > 0 ? (
            <span className="whitespace-nowrap rounded-full bg-white/[0.08] px-3 py-1.5 text-[12px] font-semibold text-chrome-300">
              {totalManagers} мен.
            </span>
          ) : undefined
        }
      />

      <Segmented options={PERIODS} value={period} onChange={setPeriod} />

      {loading && !data ? (
        <div className="mt-4 space-y-3">
          <div className="liquid-card h-48 animate-pulse" />
          <ListSkeleton rows={3} />
        </div>
      ) : error && !data ? (
        <div className="mt-4">
          <ErrorState message={error} onRetry={refresh} />
        </div>
      ) : data ? (
        <div className="mt-4 space-y-5">
          <div className="liquid-card relative overflow-hidden p-5">
            <div className="pointer-events-none absolute -right-16 -top-24 h-48 w-48 rounded-full bg-[#e1e1e1]/15 blur-[64px]" />
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium text-chrome-500">Звонков за период</p>
                <p className="stat-value mt-1.5 text-[42px] leading-none">
                  {formatNumber(data.totals.calls)}
                </p>
                <p className="mt-2 text-[12.5px] text-chrome-500">
                  {formatNumber(data.totals.demos)} демо ·{" "}
                  {plural(data.totals.callbacks, "перезвон", "перезвона", "перезвонов")} ·{" "}
                  {plural(data.totals.success, "успешный", "успешных", "успешных")}
                </p>
              </div>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.05]">
                <TrendingUp className="h-[19px] w-[19px] text-chrome-200" strokeWidth={1.8} />
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-black/20 px-3.5 py-3">
                <p className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-chrome-600">
                  Сумма сделок
                </p>
                <p className="mt-1 text-[18px] font-semibold tabular-nums text-white">
                  {formatMoney(data.totals.deal_amount)}
                </p>
              </div>
              <div className="rounded-xl bg-black/20 px-3.5 py-3">
                <p className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-chrome-600">
                  Комиссия 25%
                </p>
                <p className="mt-1 text-[18px] font-semibold tabular-nums text-[#e1e1e1]">
                  {formatMoney(data.totals.commission)}
                </p>
              </div>
            </div>

            {best ? (
              <p className="mt-3 flex items-center gap-1.5 text-[12px] text-chrome-500">
                <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#e1e1e1]" />
                Лучший по очкам: <span className="font-medium text-chrome-200">{displayName(best.manager)}</span>
              </p>
            ) : null}
          </div>

          <section>
            <SectionHeader title="Менеджеры" action={<span className="text-[12px] text-chrome-600">{metric === "calls" ? "по звонкам" : metric === "success" ? "по сделкам" : "по очкам"}</span>} />
            <div className="space-y-2.5">
              {data.managers.length > 0 && <Segmented<"points"|"calls"|"success"> value={metric} onChange={setMetric}
                options={[{value:"points",label:"Очки"},{value:"calls",label:"Звонки"},{value:"success",label:"Сделки"}]}/>}
              {data.managers.length === 0 ? (
                <EmptyState
                  icon={Target}
                  title="Менеджеров пока нет"
                  description="Статистика появится, когда администратор назначит менеджеров."
                />
              ) : (
                [...data.managers].sort((a,b) => b[metric]-a[metric]).map((manager, index) => (
                  <ManagerRow
                    key={manager.manager.id}
                    stats={manager}
                    metric={metric}
                    period={period}
                    index={index}
                    expanded={expandedId === manager.manager.id}
                    onToggle={() =>
                      setExpandedId((current) =>
                        current === manager.manager.id ? null : manager.manager.id,
                      )
                    }
                    onEditPlan={() => setPlanStats(manager)}
                  />
                ))
              )}
            </div>
          </section>
        </div>
      ) : null}

      <PlanSheet
        stats={planStats}
        onClose={() => setPlanStats(null)}
        onSaved={() => refresh()}
      />
    </div>
  );
}
