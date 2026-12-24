import { AnimatePresence, motion } from "framer-motion";
import {
  BadgeCheck,
  Check,
  ChevronDown,
  Handshake,
  Inbox,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  PhoneMissed,
  PhoneOutgoing,
  Tag,
  Target,
  Trash2,
  UserRound,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Field,
  FilterChip,
  ListSkeleton,
  LoadMore,
  PageHeader,
  ConfirmSheet,
  SectionHeader,
  Segmented,
  Sheet,
  TextArea,
  TextInput,
} from "../../components/ui";
import { NegotiatingToggle } from "../../components/NegotiatingToggle";
import { api, extractErrorMessage } from "../../lib/api";
import { cn } from "../../lib/cn";
import {
  displayName,
  formatDate,
  formatMoney,
  formatPhone,
  plural,
  relativeTime,
  truncate,
} from "../../lib/format";
import { haptic, startPhoneCall } from "../../lib/telegram";
import type { CallResult, Lead, LeadCounts, LeadStatus, UserBrief } from "../../lib/types";
import { useToast } from "../../store/ToastContext";

const PAGE_SIZE = 20;
const STATUSES: Array<LeadStatus | "ALL"> = ["ALL", "ACTIVE", "CLOSED", "SUCCESS"];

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
  CALLBACK: { label: "Перезвонить", icon: PhoneOutgoing },
  DEMO: { label: "Согласился на демо", icon: Handshake },
};

const ASSIGNABLE: LeadStatus[] = ["ACTIVE", "CLOSED", "SUCCESS"];
const GROUPABLE: CallResult[] = ["DEMO", "CALLBACK"];
const ACTIVE_SUBTABS: Array<{ value: CallResult | null; label: string }> = [
  { value: null, label: "Все активные" },
  { value: "DEMO", label: "Демо" },
  { value: "CALLBACK", label: "Перезвонить" },
];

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

function parseAmount(raw: string): number {
  const normalized = raw.replace(/\s/g, "").replace(",", ".");
  const value = Number(normalized);
  return Number.isFinite(value) ? value : 0;
}

function DealSheet({
  lead,
  saving,
  onClose,
  onSubmit,
}: {
  lead: Lead | null;
  saving: boolean;
  onClose: () => void;
  onSubmit: (amount: number, comment: string) => void;
}) {
  const [amount, setAmount] = useState("");
  const [comment, setComment] = useState("");

  useEffect(() => {
    if (!lead) return;
    setAmount(lead.deal_amount != null ? String(lead.deal_amount).replace(".", ",") : "");
    setComment(lead.deal_comment ?? "");
  }, [lead?.id, lead?.deal_amount, lead?.deal_comment]);

  const value = parseAmount(amount);
  const valid = value > 0;
  const commission = valid ? Math.round(value * 0.25 * 100) / 100 : 0;

  return (
    <Sheet
      open={lead !== null}
      onClose={onClose}
      title="Успешный лид"
      description={
        lead ? `${lead.business_name} · ${formatPhone(lead.phone)}` : undefined
      }
      footer={
        <Button
          full
          size="lg"
          loading={saving}
          disabled={!valid}
          onClick={() => onSubmit(value, comment.trim())}
        >
          Сохранить статус
        </Button>
      }
    >
      <div className="space-y-4">
        <Field
          label="Сумма заказа, ₽"
          hint={
            lead?.deal_amount != null
              ? "Уже сохранено — можно изменить."
              : "Обязательное поле: с суммы считается комиссия менеджера."
          }
        >
          <TextInput
            inputMode="decimal"
            autoFocus
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="50 000"
          />
        </Field>

        <Field label="Комментарий" hint="Необязательно">
          <TextArea
            className="min-h-[88px]"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="Оплата по счёту, детали сделки"
          />
        </Field>

        <div className="rounded-xl bg-[#30d158]/10 px-3.5 py-3">
          <div className="flex items-baseline justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.05em] text-chrome-500">
                Бизнес заплатил
              </p>
              <p className="mt-0.5 truncate text-[17px] font-semibold tabular-nums text-white">
                {valid ? formatMoney(value) : "—"}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[11px] font-medium uppercase tracking-[0.05em] text-chrome-500">
                Комиссия 25%
              </p>
              <p className="mt-0.5 text-[17px] font-semibold tabular-nums text-[#30d158]">
                {valid ? formatMoney(commission) : "—"}
              </p>
            </div>
          </div>
        </div>

        <p className="text-[12px] leading-snug text-chrome-600">
          Менеджер увидит лид во вкладке «Успешные» и получит уведомление в Telegram.
        </p>
      </div>
    </Sheet>
  );
}

function LeadRow({
  lead,
  expanded,
  onToggle,
  onChangeStatus,
  savingStatus,
  onChangeResult,
  savingResult,
  onToggleNegotiating,
  savingNegotiating,
  onOpenDealForm,
  onDelete,
  deleting,
}: {
  lead: Lead;
  expanded: boolean;
  onToggle: () => void;
  onChangeStatus: (status: LeadStatus) => void;
  savingStatus: LeadStatus | null;
  onChangeResult: (result: CallResult) => void;
  savingResult: CallResult | null;
  onToggleNegotiating: () => void;
  savingNegotiating: boolean;
  onOpenDealForm: () => void;
  onDelete: () => void;
  deleting: boolean;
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
          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12.5px] text-chrome-500">
            <span className="min-w-0 truncate">
              {lead.owner ? displayName(lead.owner) : "Менеджер неизвестен"}
            </span>
            <span className="text-chrome-800">·</span>
            <span className="shrink-0">{relativeTime(lead.created_at)}</span>
            {lead.negotiating ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#30d158]/12 px-2 py-0.5 text-[11px] font-semibold text-[#30d158]">
                <Check className="h-3 w-3" strokeWidth={3.2} />
                Переговариваем
              </span>
            ) : null}
          </div>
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
                  onClick={() => startPhoneCall(lead.phone)}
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

              {lead.niche ? (
                <p className="flex items-start gap-1.5 text-[12.5px] leading-snug text-chrome-400">
                  <Tag className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                  <span>Ниша: {lead.niche}</span>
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

              {lead.status === "SUCCESS" && lead.deal_amount != null ? (
                <div className="rounded-xl bg-[#30d158]/10 px-3 py-2.5">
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
                        Комиссия {lead.commission_percent}%
                      </p>
                      <p className="mt-0.5 text-[16px] font-semibold tabular-nums text-[#30d158]">
                        {formatMoney(lead.commission_amount)}
                      </p>
                    </div>
                  </div>
                  {lead.deal_comment ? (
                    <p className="mt-2 whitespace-pre-line text-[12px] leading-snug text-chrome-400">
                      {truncate(lead.deal_comment, 400)}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      haptic("light");
                      onOpenDealForm();
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-chrome-400 transition active:text-white"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
                    Изменить сумму
                  </button>
                </div>
              ) : null}

              {lead.status === "ACTIVE" || GROUPABLE.includes(lead.result) ? (
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-chrome-600">
                    Подгруппа лида
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {GROUPABLE.map((value) => {
                      const meta = RESULT_META[value];
                      const Icon = meta.icon;
                      const active = lead.result === value;
                      const saving = savingResult === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          disabled={savingResult !== null || active}
                          onClick={() => onChangeResult(value)}
                          className={cn(
                            "flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[12.5px] font-semibold transition active:scale-[0.98] disabled:opacity-60",
                            active
                              ? "bg-white text-black"
                              : "bg-white/[0.06] text-chrome-300 hover:bg-white/[0.1]",
                          )}
                        >
                          <Icon className="h-3.5 w-3.5" strokeWidth={2} />
                          {saving ? "…" : meta.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-[11.5px] leading-snug text-chrome-600">
                    Подгруппа раскладывает «Активные» на «Демо» и «Перезвонить» — статус лида
                    при этом не меняется.
                  </p>
                </div>
              ) : null}

              {lead.result === "DEMO" && lead.status === "ACTIVE" ? (
                <NegotiatingToggle
                  value={lead.negotiating}
                  busy={savingNegotiating}
                  onToggle={onToggleNegotiating}
                />
              ) : null}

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
                        disabled={savingStatus !== null || active}
                        onClick={() => {
                          if (status === "SUCCESS") {
                            haptic("light");
                            onOpenDealForm();
                            return;
                          }
                          onChangeStatus(status);
                        }}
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
                <p className="mt-2 flex items-start gap-1.5 text-[11.5px] leading-snug text-chrome-600">
                  <BadgeCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                  Для «Успешного» нужна сумма заказа — с неё менеджеру считается комиссия 25%.
                </p>
              </div>

              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  haptic("light");
                  onDelete();
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#ff453a]/10 px-3 py-2.5 text-[12.5px] font-semibold text-[#ff6961] transition active:bg-[#ff453a]/20 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={2.2} />
                {deleting ? "Удаляем…" : "Удалить лид"}
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export function AdminLeads() {
  const toast = useToast();
  const [status, setStatus] = useState<LeadStatus | "ALL">("ACTIVE");
  const [resultFilter, setResultFilter] = useState<CallResult | null>(null);
  const [managerId, setManagerId] = useState<number | null>(null);
  const [managers, setManagers] = useState<UserBrief[]>([]);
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
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [dealLead, setDealLead] = useState<Lead | null>(null);
  const [saving, setSaving] = useState<{ leadId: number; status: LeadStatus } | null>(null);
  const [savingResult, setSavingResult] = useState<{ leadId: number; result: CallResult } | null>(
    null,
  );
  const [negotiatingId, setNegotiatingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const managerName = useMemo(
    () => displayName(managers.find((item) => item.id === managerId) ?? null),
    [managerId, managers],
  );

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
        result: resultFilter ?? undefined,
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
  }, [status, resultFilter, managerId, reload]);

  const loadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const response = await api.leads({
        status: status === "ALL" ? undefined : status,
        result: resultFilter ?? undefined,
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
      setDealLead(null);
      toast.success("Статус обновлён", `${updated.business_name} — ${updated.status_label}`);
      setReload((value) => value + 1);
    } catch (reason) {
      toast.error("Не удалось сменить статус", extractErrorMessage(reason));
    } finally {
      setSaving(null);
    }
  };

  const changeResult = async (lead: Lead, next: CallResult) => {
    if (lead.result === next || savingResult) return;
    setSavingResult({ leadId: lead.id, result: next });
    try {
      const updated = await api.setLeadStatus(lead.id, lead.status, { result: next });
      haptic("success");
      toast.success(
        "Подгруппа обновлена",
        `${updated.business_name} — ${updated.result_label}`,
      );
      setReload((value) => value + 1);
    } catch (reason) {
      toast.error("Не удалось изменить итог звонка", extractErrorMessage(reason));
    } finally {
      setSavingResult(null);
    }
  };

  const toggleNegotiating = async (lead: Lead) => {
    if (negotiatingId !== null) return;
    setNegotiatingId(lead.id);
    try {
      const updated = await api.setLeadNegotiating(lead.id, !lead.negotiating);
      haptic("success");
      toast.success(
        updated.negotiating ? "Переговоры отмечены" : "Отметка снята",
        updated.business_name,
      );
      setReload((value) => value + 1);
    } catch (reason) {
      toast.error("Не удалось сохранить отметку", extractErrorMessage(reason));
    } finally {
      setNegotiatingId(null);
    }
  };

  const submitDeal = async (amount: number, comment: string) => {
    const lead = dealLead;
    if (!lead || saving) return;
    setSaving({ leadId: lead.id, status: "SUCCESS" });
    try {
      const updated = await api.setLeadStatus(lead.id, "SUCCESS", {
        amount,
        comment,
      });
      haptic("success");
      setDealLead(null);
      toast.success(
        "Успешный лид сохранён",
        `${updated.business_name} — ${formatMoney(updated.deal_amount ?? amount)}, менеджеру ${formatMoney(
          updated.commission_amount ?? 0,
        )}`,
      );
      setReload((value) => value + 1);
    } catch (reason) {
      toast.error("Не удалось сохранить сделку", extractErrorMessage(reason));
    } finally {
      setSaving(null);
    }
  };

  const removeLead = async (lead: Lead) => {
    if (deletingId !== null) return;
    setDeletingId(lead.id);
    try {
      await api.deleteLead(lead.id);
      haptic("success");
      setExpandedId(null);
      toast.success("Лид удалён", lead.business_name);
      setReload((value) => value + 1);
    } catch (reason) {
      toast.error("Не удалось удалить лид", extractErrorMessage(reason));
    } finally {
      setDeletingId(null);
    }
  };

  const clearAllLeads = async () => {
    if (managerId === null || clearing) return;
    setClearing(true);
    try {
      const response = await api.clearLeads(managerId);
      haptic("success");
      setClearOpen(false);
      setExpandedId(null);
      toast.success(
        "Лиды удалены",
        `${managerName} · ${plural(response.removed, "лид", "лида", "лидов")}`,
      );
      setReload((value) => value + 1);
    } catch (reason) {
      toast.error("Не удалось удалить лиды", extractErrorMessage(reason));
    } finally {
      setClearing(false);
    }
  };

  const emptyMeta = useMemo(() => {
    if (resultFilter === "DEMO") {
      return {
        title: "Демо-лидов нет",
        description: "Здесь появятся лиды, где менеджер договорился о демонстрации.",
      };
    }
    if (resultFilter === "CALLBACK") {
      return {
        title: "Перезвонов нет",
        description: "Здесь появятся лиды, где клиент просил связаться позже.",
      };
    }
    if (status === "ALL") {
      return {
        title: "Лидов пока нет",
        description: "Менеджеры создают лиды после звонков по базе — статус ставится сразу.",
      };
    }
    if (status === "ACTIVE") {
      return {
        title: "Активных лидов нет",
        description: "Сюда попадают демо и договорённости перезвонить.",
      };
    }
    return {
      title: `${STATUS_META[status].short}: пусто`,
      description: "Здесь появятся лиды, которым вы поставите этот статус.",
    };
  }, [status, resultFilter]);

  const hasMore = items.length < total;

  return (
    <div>
      <PageHeader
        title="Лиды"
        subtitle="Демо, перезвоны и закрытые — статус ставится сам"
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
        onChange={(next) => {
          setResultFilter(null);
          setStatus(next);
        }}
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

      <section className="mt-4">
        <SectionHeader
          title="Менеджер"
          action={
            managerId !== null ? (
              <div className="flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => {
                    haptic("light");
                    setClearOpen(true);
                  }}
                  className="flex items-center gap-1 text-[12px] font-medium text-[#ff6961] transition active:text-[#ff8f89]"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={2.2} />
                  Удалить все
                </button>
                <button
                  type="button"
                  onClick={() => setManagerId(null)}
                  className="text-[12px] font-medium text-chrome-500 transition active:text-white"
                >
                  Сбросить
                </button>
              </div>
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
                onToggle={() =>
                  setExpandedId((current) => (current === lead.id ? null : lead.id))
                }
                onChangeStatus={(next) => void changeStatus(lead, next)}
                savingStatus={saving?.leadId === lead.id ? saving.status : null}
                onChangeResult={(next) => void changeResult(lead, next)}
                savingResult={savingResult?.leadId === lead.id ? savingResult.result : null}
                onToggleNegotiating={() => void toggleNegotiating(lead)}
                savingNegotiating={negotiatingId === lead.id}
                onOpenDealForm={() => setDealLead(lead)}
                onDelete={() => void removeLead(lead)}
                deleting={deletingId === lead.id}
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

      <DealSheet
        lead={dealLead}
        saving={saving?.status === "SUCCESS"}
        onClose={() => {
          if (saving) return;
          setDealLead(null);
        }}
        onSubmit={(amount, comment) => void submitDeal(amount, comment)}
      />

      <ConfirmSheet
        open={clearOpen}
        onClose={() => {
          if (clearing) return;
          setClearOpen(false);
        }}
        onConfirm={() => void clearAllLeads()}
        title="Удалить все лиды?"
        message={`Все лиды менеджера ${managerName} исчезнут без возможности восстановления.`}
        confirmLabel="Удалить все"
        loading={clearing}
        danger
      />
    </div>
  );
}
