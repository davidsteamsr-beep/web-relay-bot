import { Phone, Trash2, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Avatar,
  Button,
  ConfirmSheet,
  EmptyState,
  ErrorState,
  ListSkeleton,
  LoadMore,
  PageHeader,
  Sheet,
} from "../../components/ui";
import { api, extractErrorMessage } from "../../lib/api";
import { displayName, formatNumber, formatPhone, plural, relativeTime } from "../../lib/format";
import { haptic } from "../../lib/telegram";
import type { BaseManagerEntry, PhoneContact } from "../../lib/types";
import { useApi } from "../../lib/useApi";
import { useToast } from "../../store/ToastContext";

const PAGE_SIZE = 20;

export function AdminBases() {
  const toast = useToast();
  const { data, loading, error, refresh, setData } = useApi(() => api.baseSummary(), []);
  const [active, setActive] = useState<BaseManagerEntry | null>(null);
  const [clearTarget, setClearTarget] = useState<BaseManagerEntry | null>(null);
  const [items, setItems] = useState<PhoneContact[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [listLoading, setListLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [clearing, setClearing] = useState(false);

  const managers = data?.managers ?? [];
  const [bySize, setBySize] = useState(false);
  const withBase = useMemo(
    () => managers.filter((item) => item.count > 0).length,
    [managers],
  );

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    setListLoading(true);
    setListError(null);
    setItems([]);
    setTotal(active.count);
    setPage(1);
    setConfirming(false);
    api
      .adminBaseContacts(active.manager.id, 1, PAGE_SIZE)
      .then((response) => {
        if (cancelled) return;
        setItems(response.items);
        setTotal(response.total);
      })
      .catch((reason) => {
        if (!cancelled) setListError(extractErrorMessage(reason));
      })
      .finally(() => {
        if (!cancelled) setListLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [active]);

  const loadMore = async () => {
    if (!active || loadingMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const response = await api.adminBaseContacts(active.manager.id, nextPage, PAGE_SIZE);
      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        return [...prev, ...response.items.filter((item) => !seen.has(item.id))];
      });
      setTotal(response.total);
      setPage(nextPage);
    } catch (reason) {
      setListError(extractErrorMessage(reason));
    } finally {
      setLoadingMore(false);
    }
  };

  const removeContact = async (contact: PhoneContact) => {
    if (deletingId !== null) return;
    setDeletingId(contact.id);
    try {
      const response = await api.deleteContact(contact.id);
      haptic("success");
      setItems((prev) => prev.filter((item) => item.id !== contact.id));
      setTotal((current) => Math.max(0, current - response.removed));
      toast.success("Номер удалён", contact.business_name);
      refresh();
    } catch (reason) {
      toast.error("Не удалось удалить номер", extractErrorMessage(reason));
    } finally {
      setDeletingId(null);
    }
  };

  const clearBase = async (entry: BaseManagerEntry) => {
    if (clearing) return;
    setClearing(true);
    try {
      const response = await api.clearBase(entry.manager.id);
      haptic("success");
      if (active?.manager.id === entry.manager.id) {
        setItems([]);
        setTotal(0);
      }
      setConfirming(false);
      setClearTarget(null);
      setData((previous) =>
        previous
          ? {
              ...previous,
              total: Math.max(0, previous.total - response.removed),
              managers: previous.managers.map((item) =>
                item.manager.id === entry.manager.id
                  ? { ...item, count: 0, last_created_at: null }
                  : item,
              ),
            }
          : previous,
      );
      toast.success(
        "База удалена",
        `${displayName(entry.manager)} · ${plural(
          response.removed,
          "номер",
          "номера",
          "номеров",
        )}`,
      );
      refresh();
    } catch (reason) {
      toast.error("Не удалось удалить базу", extractErrorMessage(reason));
    } finally {
      setClearing(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Базы"
        subtitle="Номера менеджеров на обзвон"
        right={
          data ? (
            <span className="whitespace-nowrap rounded-full bg-white/[0.08] px-3 py-1.5 text-[12px] font-semibold text-chrome-300">
              {plural(data.total, "номер", "номера", "номеров")}
            </span>
          ) : undefined
        }
      />

      {loading && !data ? (
        <div className="space-y-3">
          <div className="liquid-card h-28 animate-pulse" />
          <ListSkeleton rows={3} tall />
        </div>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : data ? (
        <div className="space-y-4">
          <div className="liquid-card flex items-center gap-3.5 p-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04]">
              <Phone className="h-[19px] w-[19px] text-chrome-200" strokeWidth={1.8} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[24px] font-semibold leading-none tracking-[-0.03em] text-white">
                {formatNumber(data.total)}
              </p>
              <p className="mt-1.5 text-[12px] text-chrome-500">
                {plural(data.total, "номер ждёт", "номера ждут", "номеров ждут")} звонка
              </p>
              <p className="mt-0.5 text-[11.5px] text-chrome-600">
                {formatNumber(withBase)} из {formatNumber(managers.length)} менеджеров с базой
              </p>
            </div>
            <Users className="h-4 w-4 shrink-0 text-chrome-600" />
          </div>

          <div className="space-y-2.5">
            {managers.length > 1 && <button className="btn-ghost px-4 text-sm" aria-pressed={bySize}
              onClick={() => setBySize(!bySize)}>{bySize ? "Исходный порядок" : "Сначала большие базы"}</button>}
            {managers.length === 0 ? (
              <EmptyState
                icon={Users}
                title="Менеджеров пока нет"
                description="Назначьте роль «Менеджер» в карточке пользователя и выдайте номера командой /send."
              />
            ) : (
              (bySize ? [...managers].sort((a,b) => b.count-a.count) : managers).map((entry) => (
                <div key={entry.manager.id} className="liquid-card flex items-center gap-2 p-3">
                  <button
                    type="button"
                    onClick={() => {
                      haptic("light");
                      setActive(entry);
                    }}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left transition active:bg-white/[0.03]"
                  >
                    <Avatar user={entry.manager} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold tracking-[-0.015em] text-white">
                        {displayName(entry.manager)}
                      </p>
                      <p className="mt-0.5 truncate text-[12px] text-chrome-500">
                        {entry.blocked ? "заблокирован · " : ""}
                        {entry.count > 0
                          ? `${plural(entry.count, "номер", "номера", "номеров")} · последний ${relativeTime(
                              entry.last_created_at,
                            )}`
                          : "база пуста"}
                      </p>
                    </div>
                  </button>

                  {entry.count > 0 ? (
                    <button
                      type="button"
                      aria-label={`Удалить базу ${displayName(entry.manager)}`}
                      disabled={clearing}
                      onClick={() => {
                        haptic("light");
                        setClearTarget(entry);
                      }}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-chrome-400 transition active:bg-[#e1e1e1]/15 active:text-[#e1e1e1] disabled:opacity-50"
                    >
                      <Trash2 className="h-[17px] w-[17px]" strokeWidth={2} />
                    </button>
                  ) : (
                    <span className="shrink-0 rounded-full bg-white/[0.04] px-2.5 py-1 text-[11.5px] font-semibold tabular-nums text-chrome-600">
                      0
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      <Sheet
        open={active !== null}
        onClose={() => {
          if (clearing) return;
          setActive(null);
        }}
        title={active ? displayName(active.manager) : "База"}
        description={
          active
            ? `${plural(total, "номер", "номера", "номеров")} в базе на обзвон`
            : undefined
        }
        footer={
          active ? (
            confirming ? (
              <div className="flex gap-2">
                <Button variant="ghost" full disabled={clearing} onClick={() => setConfirming(false)}>
                  Отмена
                </Button>
                <Button variant="danger" full loading={clearing} onClick={() => void clearBase(active)}>
                  Удалить {formatNumber(total)}
                </Button>
              </div>
            ) : (
              <Button
                variant="ghost"
                full
                disabled={total === 0}
                onClick={() => {
                  haptic("light");
                  setConfirming(true);
                }}
              >
                Очистить базу
              </Button>
            )
          ) : undefined
        }
      >
        {active ? (
          <div className="space-y-2">
            {confirming ? (
              <p className="rounded-xl bg-[#e1e1e1]/10 px-3.5 py-3 text-[12.5px] leading-snug text-[#e1e1e1]">
                Удаляем {plural(total, "номер", "номера", "номеров")} из базы{" "}
                {displayName(active.manager)} — восстановить не получится.
              </p>
            ) : null}

            {listLoading ? (
              <div className="space-y-2">
                <div className="h-14 animate-pulse rounded-xl bg-white/[0.03]" />
                <div className="h-14 animate-pulse rounded-xl bg-white/[0.03]" />
                <div className="h-14 animate-pulse rounded-xl bg-white/[0.03]" />
              </div>
            ) : listError ? (
              <p className="py-3 text-center text-[12.5px] text-[#e1e1e1]">{listError}</p>
            ) : items.length === 0 ? (
              <p className="rounded-xl bg-black/20 px-3.5 py-4 text-center text-[13px] leading-snug text-chrome-500">
                База пуста — админ выдаёт номера командой /send.
              </p>
            ) : (
              <>
                {items.map((contact) => (
                  <div
                    key={contact.id}
                    className="flex items-center gap-3 rounded-xl bg-black/20 px-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-medium text-white">
                        {contact.business_name}
                      </p>
                      <p className="mt-0.5 truncate text-[11.5px] tabular-nums text-chrome-500">
                        {formatPhone(contact.phone)}
                        {contact.address ? ` · ${contact.address}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Удалить ${contact.business_name}`}
                      disabled={deletingId !== null}
                      onClick={() => void removeContact(contact)}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-chrome-500 transition active:bg-[#e1e1e1]/15 active:text-[#e1e1e1] disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={2} />
                    </button>
                  </div>
                ))}
                <LoadMore
                  hasMore={items.length < total}
                  loading={loadingMore}
                  onClick={() => void loadMore()}
                  total={total}
                />
              </>
            )}
          </div>
        ) : null}
      </Sheet>

      <ConfirmSheet
        open={clearTarget !== null}
        onClose={() => {
          if (clearing) return;
          setClearTarget(null);
        }}
        onConfirm={() => {
          if (clearTarget) void clearBase(clearTarget);
        }}
        title="Удалить базу?"
        message={
          clearTarget
            ? `База ${displayName(clearTarget.manager)}: будет удалено ${plural(
                clearTarget.count,
                "номер",
                "номера",
                "номеров",
              )}. Восстановить не получится.`
            : ""
        }
        confirmLabel="Удалить базу"
        loading={clearing}
        danger
      />
    </div>
  );
}
