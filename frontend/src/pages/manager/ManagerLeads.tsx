import { motion } from "framer-motion";
import {
  ArrowUpRight,
  AtSign,
  Globe,
  Handshake,
  Inbox,
  Mail,
  Phone,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Badge,
  EmptyState,
  ErrorState,
  ListSkeleton,
  LoadMore,
  PageHeader,
  Segmented,
} from "../../components/ui";
import { api, extractErrorMessage } from "../../lib/api";
import { cn } from "../../lib/cn";
import { displayName, formatDate, relativeTime } from "../../lib/format";
import { openExternalLink, openTelegramLink } from "../../lib/telegram";
import type { Lead, LeadCounts, LeadStatus } from "../../lib/types";
import { useAuth } from "../../store/AuthContext";

const PAGE_SIZE = 20;

type LeadBadgeTone = "warn" | "success" | "danger";

const STATUS_META: Record<
  LeadStatus,
  {
    label: string;
    tone: LeadBadgeTone;
    emptyTitle: string;
    emptyDescription: string;
    emptyIcon: LucideIcon;
    monogramClass: string;
  }
> = {
  ACTIVE: {
    label: "Активные",
    tone: "warn",
    emptyTitle: "Активных лидов нет",
    emptyDescription:
      "Опубликуйте бизнес в топике «Отчёты» — бот сам создаст карточку и добавит её сюда.",
    emptyIcon: Inbox,
    monogramClass:
      "bg-[linear-gradient(180deg,rgba(255,255,255,0.16),rgba(255,255,255,0.04))] text-white ring-1 ring-white/[0.1]",
  },
  CLOSED: {
    label: "Закрытые",
    tone: "danger",
    emptyTitle: "Закрытых лидов нет",
    emptyDescription: "Лид попадёт сюда, когда администратор поставит на сообщение реакцию отказа.",
    emptyIcon: XCircle,
    monogramClass: "bg-white/[0.04] text-chrome-500 ring-1 ring-white/[0.06]",
  },
  SUCCESS: {
    label: "Успешные",
    tone: "success",
    emptyTitle: "Успешных лидов пока нет",
    emptyDescription: "Администратор отметит успех реакцией на сообщение — лид переедет в эту категорию.",
    emptyIcon: Handshake,
    monogramClass: "bg-[#30d158]/12 text-[#30d158] ring-1 ring-[#30d158]/20",
  },
};

const STATUS_ORDER: LeadStatus[] = ["ACTIVE", "CLOSED", "SUCCESS"];

function countFor(counts: LeadCounts, status: LeadStatus): number {
  if (status === "ACTIVE") return counts.active;
  if (status === "CLOSED") return counts.closed;
  return counts.success;
}

type ContactKind = "url" | "username" | "email" | "phone";

const CONTACT_ICONS: Record<ContactKind, LucideIcon> = {
  url: Globe,
  username: AtSign,
  email: Mail,
  phone: Phone,
};

function contactKind(contact: string): ContactKind {
  if (contact.startsWith("@")) return "username";
  if (contact.includes("@")) return "email";
  if (/^(https?:\/\/|www\.|t\.me\/|telegram\.me\/)/i.test(contact)) return "url";
  return "phone";
}

function openContact(contact: string, kind: ContactKind): void {
  if (kind === "username") {
    openTelegramLink(`https://t.me/${contact.slice(1)}`);
    return;
  }
  if (kind === "url") {
    const raw = contact.startsWith("www.") ? `https://${contact}` : contact;
    const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    if (/^https?:\/\/(t\.me|telegram\.me)\//i.test(url)) {
      openTelegramLink(url);
      return;
    }
    openExternalLink(url);
    return;
  }
  if (kind === "email") {
    openExternalLink(`mailto:${contact}`);
    return;
  }
  openExternalLink(`tel:${contact.replace(/[^\d+]/g, "")}`);
}

function monogramFor(name: string): string {
  const words = name.replace(/[«»"'()]/g, " ").split(/\s+/).filter(Boolean);
  const letters = words.slice(0, 2).map((word) => Array.from(word)[0] ?? "").join("");
  return (letters || name.slice(0, 1) || "Л").toUpperCase();
}

function LeadCard({
  lead,
  index,
  showOwner,
}: {
  lead: Lead;
  index: number;
  showOwner: boolean;
}) {
  const meta = STATUS_META[lead.status];
  const ownerName = showOwner && lead.owner ? displayName(lead.owner) : null;
  const messageUrl = lead.message_url;

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index, 6) * 0.04, ease: [0.22, 1, 0.36, 1] }}
      className="liquid-card overflow-hidden"
    >
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] text-[15px] font-semibold tracking-[-0.02em]",
              meta.monogramClass,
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
              {ownerName ? <span> · {ownerName}</span> : null}
            </p>
          </div>
        </div>

        {lead.contacts.length > 0 ? (
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {lead.contacts.map((contact) => {
              const kind = contactKind(contact);
              const Icon = CONTACT_ICONS[kind];
              return (
                <button
                  key={contact}
                  type="button"
                  title={contact}
                  onClick={() => openContact(contact, kind)}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/[0.05] px-2.5 py-1.5 text-[12.5px] font-medium text-chrome-200 transition hover:bg-white/[0.09] active:scale-[0.97]"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-chrome-500" strokeWidth={2} />
                  <span className="truncate">{contact}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {lead.note ? (
          <p className="mt-3 line-clamp-4 whitespace-pre-line text-[13px] leading-relaxed text-chrome-400">
            {lead.note}
          </p>
        ) : null}

        <div className="hairline-dotted mt-3.5" />

        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="truncate text-[11.5px] text-chrome-600">
            {lead.status_changed_at
              ? `Статус обновлён ${relativeTime(lead.status_changed_at)}`
              : `Создан ${relativeTime(lead.created_at)}`}
          </span>
          {messageUrl ? (
            <button
              type="button"
              onClick={() => openTelegramLink(messageUrl)}
              className="flex shrink-0 items-center gap-0.5 text-[12.5px] font-medium text-chrome-300 transition active:text-white"
            >
              Сообщение
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>
    </motion.article>
  );
}

export function ManagerLeads() {
  const { user } = useAuth();
  const showOwner = user?.role === "ADMIN";
  const [searchParams, setSearchParams] = useSearchParams();
  const rawStatus = searchParams.get("status");
  const status: LeadStatus = rawStatus === "CLOSED" || rawStatus === "SUCCESS" ? rawStatus : "ACTIVE";
  const setStatus = (next: LeadStatus) => {
    setSearchParams(next === "ACTIVE" ? {} : { status: next }, { replace: true });
  };
  const [items, setItems] = useState<Lead[]>([]);
  const [counts, setCounts] = useState<LeadCounts>({ active: 0, closed: 0, success: 0 });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .leads({ status, page: 1, page_size: PAGE_SIZE })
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
  }, [status, reload]);

  const loadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const response = await api.leads({ status, page: nextPage, page_size: PAGE_SIZE });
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

  const meta = STATUS_META[status];
  const hasMore = items.length < total;

  return (
    <div>
      <PageHeader
        title="Мои лиды"
        subtitle={showOwner ? "Бизнесы менеджеров из топика «Отчёты»" : "Бизнесы из топика «Отчёты»"}
      />

      <Segmented
        options={STATUS_ORDER.map((value) => ({
          value,
          label: STATUS_META[value].label,
          count: countFor(counts, value),
        }))}
        value={status}
        onChange={setStatus}
      />

      <p className="mt-3 px-1 text-[12px] leading-snug text-chrome-500">
        Статус ставят администраторы реакциями на сообщение в Telegram — в Mini App он обновится
        автоматически. Без реакции лид остаётся активным.
      </p>

      <div className="mt-4 space-y-2.5">
        {loading ? (
          <ListSkeleton rows={3} tall />
        ) : error && items.length === 0 ? (
          <ErrorState message={error} onRetry={() => setReload((value) => value + 1)} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={meta.emptyIcon}
            title={meta.emptyTitle}
            description={meta.emptyDescription}
          />
        ) : (
          <>
            {items.map((lead, index) => (
              <LeadCard key={lead.id} lead={lead} index={index} showOwner={showOwner} />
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
