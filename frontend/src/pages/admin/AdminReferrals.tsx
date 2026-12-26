import { AnimatePresence, motion } from "framer-motion";
import { Link2, Plus, UserPlus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Avatar,
  Badge,
  Button,
  ConfirmSheet,
  EmptyState,
  ErrorState,
  Field,
  ListSkeleton,
  PageHeader,
  SearchInput,
  SectionHeader,
  Sheet,
} from "../../components/ui";
import { api, extractErrorMessage } from "../../lib/api";
import { cn } from "../../lib/cn";
import { displayName, plural, relativeTime, roleLabel } from "../../lib/format";
import { haptic } from "../../lib/telegram";
import type { User } from "../../lib/types";
import { useApi, useDebounced } from "../../lib/useApi";
import { useToast } from "../../store/ToastContext";

export function AdminReferrals() {
  const toast = useToast();
  const { data, loading, error, refresh } = useApi(() => api.referralLinks(), []);
  const [bindOpen, setBindOpen] = useState(false);
  const [managerId, setManagerId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<User | null>(null);
  const [results, setResults] = useState<User[]>([]);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [unlinkTarget, setUnlinkTarget] = useState<User | null>(null);
  const [unlinking, setUnlinking] = useState(false);
  const debounced = useDebounced(search.trim(), 280);

  const links = data ?? [];
  const totalInvited = useMemo(
    () => links.reduce((sum, link) => sum + link.invited.length, 0),
    [links],
  );

  useEffect(() => {
    if (!bindOpen) return;
    let cancelled = false;
    setSearching(true);
    api
      .users({ search: debounced || undefined, page_size: 50 })
      .then((page) => {
        if (!cancelled) setResults(page.items);
      })
      .catch((reason) => {
        if (!cancelled) {
          setResults([]);
          toast.error("Не удалось найти людей", extractErrorMessage(reason));
        }
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bindOpen, debounced, toast]);

  const openBind = () => {
    setManagerId(null);
    setSearch("");
    setSelected(null);
    setResults([]);
    setBindOpen(true);
  };

  const closeBind = () => {
    if (saving) return;
    setBindOpen(false);
  };

  const bind = async () => {
    if (!managerId || !selected) return;
    setSaving(true);
    try {
      await api.setReferrer(selected.id, managerId);
      const manager = links.find((link) => link.manager.id === managerId)?.manager;
      haptic("success");
      toast.success(
        "Реферал привязан",
        manager ? `${displayName(selected)} → ${displayName(manager)}` : undefined,
      );
      setBindOpen(false);
      refresh();
    } catch (reason) {
      toast.error("Не удалось привязать", extractErrorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  const unlink = async () => {
    if (!unlinkTarget) return;
    setUnlinking(true);
    try {
      await api.setReferrer(unlinkTarget.id, null);
      haptic("success");
      toast.success("Реферал отвязан", displayName(unlinkTarget));
      setUnlinkTarget(null);
      refresh();
    } catch (reason) {
      toast.error("Не удалось отвязать", extractErrorMessage(reason));
    } finally {
      setUnlinking(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Рефералы"
        subtitle="Кто кого привёл — вручную"
        right={
          <button
            type="button"
            onClick={() => {
              haptic("light");
              openBind();
            }}
            className="flex h-10 items-center gap-1.5 rounded-full bg-white px-3.5 text-[13px] font-semibold text-black transition active:scale-95"
          >
            <Plus className="h-4 w-4" strokeWidth={2.6} />
            Привязать
          </button>
        }
      />

      <div className="liquid-card flex items-center gap-3 p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.06]">
          <Link2 className="h-[18px] w-[18px] text-chrome-200" strokeWidth={1.9} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold text-white">
            {plural(totalInvited, "приглашённый", "приглашённых", "приглашённых")}
          </p>
          <p className="mt-0.5 text-[12px] text-chrome-500">
            Связка влияет на реферальную статистику менеджера.
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-2.5">
        {loading && !data ? (
          <ListSkeleton rows={4} tall />
        ) : error && !data ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : links.length === 0 ? (
          <EmptyState
            icon={UserPlus}
            title="Менеджеров пока нет"
            description="Назначьте роль «Менеджер» в карточке пользователя — тогда сюда можно будет привязывать рефералов."
          />
        ) : (
          links.map((link) => (
            <section key={link.manager.id} className="liquid-card overflow-hidden">
              <div className="flex items-center gap-3 p-4">
                <Avatar user={link.manager} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold tracking-[-0.015em] text-white">
                    {displayName(link.manager)}
                  </p>
                  <p className="mt-0.5 text-[12px] text-chrome-500">
                    {plural(link.invited.length, "приглашённый", "приглашённых", "приглашённых")}
                  </p>
                </div>
                <Badge tone={link.invited.length ? "success" : "neutral"} dot>
                  {link.invited.length ? "есть" : "пусто"}
                </Badge>
              </div>

              <AnimatePresence initial={false}>
                {link.invited.length ? (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    className="overflow-hidden"
                  >
                    <div className="hairline mx-4" />
                    <div className="space-y-1.5 p-4">
                      {link.invited.map((invited) => (
                        <div
                          key={invited.id}
                          className="flex items-center gap-3 rounded-xl bg-black/20 px-3 py-2.5"
                        >
                          <Avatar user={invited} size="xs" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13.5px] font-medium text-white">
                              {displayName(invited)}
                            </p>
                            <p className="mt-0.5 truncate text-[11.5px] text-chrome-500">
                              {roleLabel(invited.role)} · {relativeTime(invited.created_at)}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Отвязать ${displayName(invited)}`}
                            onClick={() => setUnlinkTarget(invited)}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-chrome-500 transition active:bg-[#e1e1e1]/15 active:text-[#e1e1e1]"
                          >
                            <X className="h-3.5 w-3.5" strokeWidth={2.4} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </section>
          ))
        )}
      </div>

      <Sheet
        open={bindOpen}
        onClose={closeBind}
        title="Привязать реферала"
        description="Выберите менеджера и человека, которого он привёл."
        footer={
          <Button full size="lg" loading={saving} disabled={!managerId || !selected} onClick={() => void bind()}>
            Привязать
          </Button>
        }
      >
        <div className="space-y-4">
          <div>
            <SectionHeader title="Кто привёл" className="px-0" />
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
              {links.map((link) => {
                const active = managerId === link.manager.id;
                return (
                  <button
                    key={link.manager.id}
                    type="button"
                    onClick={() => {
                      haptic("light");
                      setManagerId(link.manager.id);
                    }}
                    className={cn(
                      "flex shrink-0 items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3.5 text-[13px] font-medium transition",
                      active
                        ? "border-white/[0.2] bg-white text-black"
                        : "border-white/[0.08] bg-white/[0.05] text-chrome-300",
                    )}
                  >
                    <Avatar user={link.manager} size="xs" />
                    <span className="max-w-[140px] truncate">{displayName(link.manager)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <Field label="Кого привёл" hint="Поиск по имени, @username или Telegram ID">
            <SearchInput
              value={search}
              onChange={(value) => {
                setSearch(value);
                setSelected(null);
              }}
              placeholder="Найти человека"
            />
          </Field>

          {selected ? (
            <div className="flex items-center gap-3 rounded-2xl bg-white/[0.07] px-3 py-3">
              <Avatar user={selected} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-white">{displayName(selected)}</p>
                <p className="mt-0.5 truncate text-[12px] text-chrome-500">
                  {selected.referrer_id ? "Сейчас уже привязан — связь заменится" : roleLabel(selected.role)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-[12px] font-medium text-chrome-400 transition active:text-white"
              >
                Сбросить
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              {searching ? (
                <div className="space-y-2">
                  <div className="h-12 animate-pulse rounded-xl bg-white/[0.03]" />
                  <div className="h-12 animate-pulse rounded-xl bg-white/[0.03]" />
                  <div className="h-12 animate-pulse rounded-xl bg-white/[0.03]" />
                </div>
              ) : results.length === 0 ? (
                <p className="rounded-xl bg-black/20 px-3 py-3 text-[12.5px] text-chrome-500">
                  Никого не нашли.
                </p>
              ) : (
                results
                  .filter((item) => item.id !== managerId)
                  .map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        haptic("light");
                        setSelected(item);
                      }}
                      className="flex w-full items-center gap-3 rounded-xl bg-[#2e2e2e] px-3 py-2.5 text-left transition active:bg-[#3c3c3c]"
                    >
                      <Avatar user={item} size="xs" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-medium text-white">
                          {displayName(item)}
                        </span>
                        <span className="mt-0.5 block truncate text-[11.5px] text-chrome-500">
                          {roleLabel(item.role)}
                          {item.username ? ` · @${item.username}` : ""}
                        </span>
                      </span>
                      {item.referrer_id ? (
                        <Badge tone="warn" className="shrink-0 text-[10px]">
                          привязан
                        </Badge>
                      ) : null}
                    </button>
                  ))
              )}
            </div>
          )}
        </div>
      </Sheet>

      <ConfirmSheet
        open={unlinkTarget !== null}
        onClose={() => {
          if (!unlinking) setUnlinkTarget(null);
        }}
        onConfirm={() => void unlink()}
        title="Отвязать реферала?"
        message={
          unlinkTarget
            ? `${displayName(unlinkTarget)} исчезнет из списка приглашённых менеджера.`
            : ""
        }
        confirmLabel="Отвязать"
        loading={unlinking}
        danger
      />
    </div>
  );
}
