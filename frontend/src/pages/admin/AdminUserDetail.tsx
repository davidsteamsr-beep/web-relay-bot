import { motion } from "framer-motion";
import {
  Activity,
  Ban,
  ChevronRight,
  CircleDollarSign,
  Images,
  Link2,
  ShieldCheck,
  Trash2,
  UserPlus,
  UserRoundCheck,
  Users,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ActivityFeed } from "../../components/ActivityFeed";
import { PublicationCard } from "../../components/PublicationCard";
import { TransactionCard } from "../../components/TransactionCard";
import { UserCard } from "../../components/UserCard";
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmSheet,
  CopyField,
  EmptyState,
  ErrorState,
  IconButton,
  ListSkeleton,
  LoadMore,
  PageHeader,
  RoleBadge,
  SectionHeader,
  Sheet,
} from "../../components/ui";
import { api, extractErrorMessage } from "../../lib/api";
import { cn } from "../../lib/cn";
import {
  displayName,
  formatDate,
  formatFullDate,
  formatMoney,
  formatNumber,
  plural,
  roleLabel,
} from "../../lib/format";
import type { Role } from "../../lib/types";
import { useApi } from "../../lib/useApi";
import { usePaged } from "../../lib/usePaged";
import { useAuth } from "../../store/AuthContext";
import { useToast } from "../../store/ToastContext";

type DetailTab = "invited" | "earned" | "works" | "journal";

const roles: Role[] = ["NEW", "MANAGER", "EXECUTOR", "ADMIN"];

const roleDescriptions: Record<Role, string> = {
  NEW: "Без доступа: видит только экран ожидания",
  MANAGER: "Реферальная ссылка, приглашённые, начисления",
  EXECUTOR: "Отправка работ в канал, свои публикации",
  ADMIN: "Полный доступ: пользователи, работы, рефералы, настройки",
};

export function AdminUserDetail() {
  const params = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user: me } = useAuth();
  const userId = Number(params.id);

  const { data, loading, error, refresh, setData } = useApi(
    () => api.userDetail(userId),
    [userId],
  );
  const [tab, setTab] = useState<DetailTab>("invited");
  const [savingRole, setSavingRole] = useState<Role | null>(null);
  const [roleSheetOpen, setRoleSheetOpen] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isSelf = data && me ? data.id === me.id : false;

  const changeRole = async (role: Role): Promise<boolean> => {
    if (!data || role === data.role) return false;
    setSavingRole(role);
    try {
      const updated = await api.updateUser(data.id, { role });
      setData(updated);
      toast.success("Роль обновлена", `${displayName(updated)} — ${roleLabel(role)}`);
      return true;
    } catch (reason) {
      toast.error("Не удалось изменить роль", extractErrorMessage(reason));
      return false;
    } finally {
      setSavingRole(null);
    }
  };

  const pickRole = async (role: Role) => {
    if (role === data?.role) {
      setRoleSheetOpen(false);
      return;
    }
    const saved = await changeRole(role);
    if (saved) setRoleSheetOpen(false);
  };

  const toggleBlock = async () => {
    if (!data) return;
    setBlocking(true);
    try {
      const updated = await api.updateUser(data.id, { is_blocked: !data.is_blocked });
      setData(updated);
      toast.success(updated.is_blocked ? "Пользователь заблокирован" : "Доступ восстановлен");
    } catch (reason) {
      toast.error("Не удалось изменить статус", extractErrorMessage(reason));
    } finally {
      setBlocking(false);
    }
  };

  const removeUser = async () => {
    if (!data) return;
    setDeleting(true);
    try {
      await api.deleteUser(data.id);
      toast.success("Пользователь удалён");
      navigate("/users", { replace: true });
    } catch (reason) {
      toast.error("Не удалось удалить", extractErrorMessage(reason));
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  if (loading && !data) {
    return (
      <div>
        <PageHeader eyebrow="Профиль" title="Загрузка…" onBack={() => navigate("/users")} />
        <ListSkeleton rows={3} tall />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div>
        <PageHeader eyebrow="Профиль" title="Пользователь" onBack={() => navigate("/users")} />
        <ErrorState message={error ?? "Пользователь не найден"} onRetry={refresh} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Карточка пользователя"
        title={displayName(data)}
        subtitle={
          data.telegram_id === null
            ? `@${data.username ?? "—"} · ждёт первого входа в бота`
            : data.username
              ? `@${data.username} · ID ${data.telegram_id}`
              : `ID ${data.telegram_id}`
        }
        onBack={() => navigate("/users")}
        right={
          <IconButton label="Журнал пользователя" onClick={() => navigate(`/activity?user=${data.id}`)}>
            <Activity className="h-4 w-4" />
          </IconButton>
        }
      />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="liquid-card p-5"
      >
        <div className="flex items-center gap-4">
          <Avatar user={data} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <RoleBadge role={data.role} />
              {data.is_blocked ? (
                <Badge tone="danger" dot>
                  Заблокирован
                </Badge>
              ) : (
                <Badge tone="success" dot>
                  Активен
                </Badge>
              )}
            </div>
            <p className="mt-2 text-[11px] text-chrome-500">
              В системе с {formatFullDate(data.created_at)}
            </p>
            <p className="text-[11px] text-chrome-600">
              Визит: {data.last_seen_at ? formatDate(data.last_seen_at) : "—"}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <MiniStat label="Рефералы" value={formatNumber(data.referrals_count)} />
          <MiniStat label="Работы" value={formatNumber(data.publications_count)} />
          <MiniStat label="Сделки" value={formatNumber(data.deals_count)} />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
            <p className="text-[9px] uppercase tracking-[0.16em] text-chrome-600">Заработано</p>
            <p className="mt-1 text-[15px] font-semibold text-white">{formatMoney(data.earned_total)}</p>
          </div>
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
            <p className="text-[9px] uppercase tracking-[0.16em] text-chrome-600">В ожидании</p>
            <p className="mt-1 text-[15px] font-semibold text-chrome-200">
              {formatMoney(data.pending_total)}
            </p>
          </div>
        </div>

        {data.referrer ? (
          <Link
            to={`/users/${data.referrer.id}`}
            className="mt-3 flex items-center gap-2.5 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 transition hover:border-white/[0.16]"
          >
            <UserPlus className="h-4 w-4 text-chrome-500" />
            <div className="min-w-0 flex-1">
              <p className="text-[9px] uppercase tracking-[0.16em] text-chrome-600">Пригласил</p>
              <p className="truncate text-[12px] text-chrome-200">{displayName(data.referrer)}</p>
            </div>
            <ChevronRight className="h-4 w-4 text-chrome-600" />
          </Link>
        ) : (
          <div className="mt-3 flex items-center gap-2.5 rounded-2xl border border-white/[0.05] bg-white/[0.012] px-3 py-2.5 text-[11px] text-chrome-600">
            <Link2 className="h-4 w-4" />
            Без реферера — связь фиксируется только при первом входе по ссылке
          </div>
        )}

        {data.referral_link ? (
          <CopyField value={data.referral_link} label="Реферальная ссылка" className="mt-3" />
        ) : null}
      </motion.div>

      {/* Role management */}
      <Card className="mt-3 p-4">
        <SectionHeader title="Роль и доступ" />
        <div className="grid grid-cols-2 gap-1.5">
          {roles.map((role) => {
            const active = data.role === role;
            const disabled = isSelf && role !== data.role;
            return (
              <button
                key={role}
                type="button"
                disabled={disabled || savingRole !== null || active}
                onClick={() => void changeRole(role)}
                className={cn(
                  "relative rounded-xl border px-2 py-2.5 text-[11px] font-medium transition",
                  active
                    ? "border-white/20 bg-gradient-to-b from-white/[0.16] to-white/[0.04] text-white"
                    : "border-white/[0.07] bg-white/[0.02] text-chrome-400 hover:border-white/20 hover:text-white",
                  disabled && "cursor-not-allowed opacity-40",
                )}
              >
                {savingRole === role ? "…" : roleLabel(role)}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[10.5px] leading-relaxed text-chrome-600">
          {data.role === "NEW"
            ? "Пока роль «Новый», доступ в приложение закрыт — человек видит только экран ожидания."
            : "Смена роли действует сразу: приложение обновится при следующем открытии."}
        </p>

        <Button
          variant="ghost"
          size="sm"
          full
          className="mt-3"
          disabled={isSelf}
          onClick={() => setRoleSheetOpen(true)}
          icon={<ShieldCheck className="h-3.5 w-3.5" />}
        >
          Поменять роль
        </Button>
        {isSelf ? (
          <p className="mt-2 text-[10.5px] leading-relaxed text-chrome-600">
            Свою роль изменить нельзя — назначьте второго администратора через ADMIN_IDS.
          </p>
        ) : null}

        <div className="hairline my-4" />

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[12.5px] font-medium text-chrome-100">
              {data.is_blocked ? "Доступ заблокирован" : "Доступ к приложению"}
            </p>
            <p className="mt-0.5 text-[10.5px] leading-relaxed text-chrome-600">
              {data.is_blocked
                ? "Пользователь не сможет войти и получать данные"
                : "Блокировка немедленно закроет вход в CRM"}
            </p>
          </div>
          <Button
            variant={data.is_blocked ? "ghost" : "danger"}
            size="sm"
            loading={blocking}
            disabled={isSelf}
            onClick={() => void toggleBlock()}
            icon={data.is_blocked ? <UserRoundCheck className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
          >
            {data.is_blocked ? "Разблокировать" : "Блок"}
          </Button>
        </div>
      </Card>

      {/* Tabs */}
      <div className="mt-5">
        <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl border border-white/[0.07] bg-white/[0.025] p-1">
          {(
            [
              { value: "invited", label: "Приглашённые", icon: Users },
              { value: "earned", label: "Начисления", icon: Wallet },
              { value: "works", label: "Работы", icon: Images },
              { value: "journal", label: "Журнал", icon: Activity },
            ] as Array<{ value: DetailTab; label: string; icon: typeof Users }>
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setTab(item.value)}
                className={cn(
                  "flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-[11.5px] font-medium transition",
                  active
                    ? "bg-gradient-to-b from-white/[0.16] to-white/[0.05] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]"
                    : "text-chrome-500 hover:text-chrome-200",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="mt-3">
          {tab === "invited" ? <InvitedTab userId={data.id} /> : null}
          {tab === "earned" ? <TransactionsTab userId={data.id} direction="earned" /> : null}
          {tab === "works" ? <WorksTab userId={data.id} /> : null}
          {tab === "journal" ? <JournalTab userId={data.id} /> : null}
        </div>
      </div>

      {/* Danger zone */}
      {!isSelf ? (
        <div className="mt-6 rounded-3xl border border-red-400/[0.12] bg-red-500/[0.02] p-4">
          <p className="text-[12.5px] font-medium text-red-200/90">Удаление профиля</p>
          <p className="mt-1 text-[10.5px] leading-relaxed text-chrome-600">
            Возможно только без реферальных начислений. Действие необратимо и фиксируется в журнале.
          </p>
          <Button
            variant="danger"
            size="sm"
            className="mt-3"
            onClick={() => setConfirmDelete(true)}
            icon={<Trash2 className="h-3.5 w-3.5" />}
          >
            Удалить пользователя
          </Button>
        </div>
      ) : null}

      <Sheet
        open={roleSheetOpen}
        onClose={() => setRoleSheetOpen(false)}
        title="Поменять роль"
        description={`${displayName(data)} — сейчас ${roleLabel(data.role)}`}
      >
        <div className="space-y-2">
          {roles.map((role) => {
            const active = data.role === role;
            return (
              <button
                key={role}
                type="button"
                disabled={savingRole !== null || active}
                onClick={() => void pickRole(role)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition",
                  active
                    ? "border-white/20 bg-white/[0.06]"
                    : "border-white/[0.07] bg-white/[0.02] hover:border-white/20",
                  savingRole !== null && !active && "opacity-60",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium text-white">
                    {savingRole === role ? "Сохраняем…" : roleLabel(role)}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-relaxed text-chrome-500">
                    {roleDescriptions[role]}
                  </span>
                </span>
                {active ? (
                  <Badge tone="success" dot>
                    Текущая
                  </Badge>
                ) : (
                  <ChevronRight className="h-4 w-4 text-chrome-600" />
                )}
              </button>
            );
          })}
        </div>
      </Sheet>

      <ConfirmSheet
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void removeUser()}
        title="Удалить пользователя?"
        message={`${displayName(data)} будет удалён из CRM. Профиль без начислений удаляется безвозвратно.`}
        confirmLabel="Удалить"
        loading={deleting}
        danger
      />
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-center">
      <p className="text-[9px] uppercase tracking-[0.14em] text-chrome-600">{label}</p>
      <p className="mt-1 text-[16px] font-semibold text-white">{value}</p>
    </div>
  );
}

function InvitedTab({ userId }: { userId: number }) {
  const navigate = useNavigate();
  const { data, loading, error, refresh } = useApi(() => api.userInvited(userId), [userId]);

  if (loading) return <ListSkeleton rows={3} />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;
  if (!data?.length) {
    return (
      <EmptyState
        icon={UserPlus}
        title="Нет приглашённых"
        description="Пользователь пока не привёл никого по реферальной ссылке."
      />
    );
  }
  return (
    <div className="space-y-2.5">
      {data.map((invited) => (
        <UserCard
          key={invited.id}
          user={invited}
          onClick={() => navigate(`/users/${invited.id}`)}
        />
      ))}
    </div>
  );
}

function TransactionsTab({
  userId,
  direction,
}: {
  userId: number;
  direction: "earned" | "deals";
}) {
  const { items, total, loading, loadingMore, error, hasMore, loadMore, refresh } = usePaged(
    (page) => api.userTransactions(userId, direction, page, 20),
    `${userId}|${direction}`,
  );

  if (loading) return <ListSkeleton rows={3} tall />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;
  if (!items.length) {
    return (
      <EmptyState
        icon={CircleDollarSign}
        title={direction === "earned" ? "Начислений нет" : "Сделок нет"}
        description={
          direction === "earned"
            ? "Комиссии по приглашённым пользователям появятся здесь."
            : "Этот пользователь ещё не участвовал в сделках как приглашённый."
        }
      />
    );
  }
  return (
    <div className="space-y-2.5">
      {items.map((transaction) => (
        <TransactionCard key={transaction.id} transaction={transaction} />
      ))}
      <LoadMore hasMore={hasMore} loading={loadingMore} onClick={loadMore} total={total} />
    </div>
  );
}

function WorksTab({ userId }: { userId: number }) {
  const { items, total, loading, loadingMore, error, hasMore, loadMore, refresh } = usePaged(
    (page) => api.userPublications(userId, page, 20),
    `${userId}|works`,
  );

  if (loading) return <ListSkeleton rows={2} tall />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;
  if (!items.length) {
    return (
      <EmptyState
        icon={Images}
        title="Работ пока нет"
        description="Отправленные исполнителем работы появятся здесь после публикации в канал."
      />
    );
  }
  return (
    <div className="space-y-2.5">
      {items.map((publication) => (
        <PublicationCard key={publication.id} publication={publication} showAuthor={false} />
      ))}
      <LoadMore hasMore={hasMore} loading={loadingMore} onClick={loadMore} total={total} />
    </div>
  );
}

function JournalTab({ userId }: { userId: number }) {
  const { items, total, loading, loadingMore, error, hasMore, loadMore, refresh } = usePaged(
    (page) => api.userActivity(userId, page, 30),
    `${userId}|journal`,
  );

  if (loading) return <ListSkeleton rows={4} />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;
  if (!items.length) {
    return <EmptyState icon={Activity} title="Журнал пуст" description="Действия пользователя будут записаны автоматически." />;
  }
  return (
    <div>
      <ActivityFeed items={items} showUser={false} />
      <LoadMore hasMore={hasMore} loading={loadingMore} onClick={loadMore} total={total} />
    </div>
  );
}
