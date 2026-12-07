import { motion } from "framer-motion";
import {
  Activity,
  Ban,
  ChevronRight,
  CircleDollarSign,
  Ellipsis,
  Images,
  Link2,
  Send,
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
  ConfirmSheet,
  CopyField,
  EmptyState,
  ErrorState,
  ListSkeleton,
  LoadMore,
  RoleBadge,
  Sheet,
} from "../../components/ui";
import { api, extractErrorMessage } from "../../lib/api";
import {
  displayName,
  formatDate,
  formatFullDate,
  formatMoney,
  formatNumber,
  relativeTime,
  roleLabel,
} from "../../lib/format";
import { openTelegramLink } from "../../lib/telegram";
import type { Role } from "../../lib/types";
import { useApi } from "../../lib/useApi";
import { usePaged } from "../../lib/usePaged";
import { useAuth } from "../../store/AuthContext";
import { useToast } from "../../store/ToastContext";

type DetailTab = "invited" | "earned" | "works" | "journal";

const roles: Role[] = ["NEW", "MANAGER", "EXECUTOR", "ADMIN"];

const roleDescriptions: Record<Role, string> = {
  NEW: "Без доступа — только экран ожидания",
  MANAGER: "Реферальная ссылка и начисления",
  EXECUTOR: "Работы в канал и статистика",
  ADMIN: "Полный доступ ко всем разделам",
};

const tabs: Array<{ value: DetailTab; label: string }> = [
  { value: "invited", label: "Приглашённые" },
  { value: "earned", label: "Начисления" },
  { value: "works", label: "Работы" },
  { value: "journal", label: "Журнал" },
];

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
  const [moreOpen, setMoreOpen] = useState(false);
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
      setMoreOpen(false);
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

  const writeToUser = () => {
    if (!data) return;
    if (data.username) openTelegramLink(`https://t.me/${data.username}`);
    else toast.info("Нет юзернейма", "Напишите человеку по ID в Telegram");
  };

  if (loading && !data) {
    return (
      <div>
        <BackRow />
        <ListSkeleton rows={3} tall />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div>
        <BackRow />
        <ErrorState message={error ?? "Пользователь не найден"} onRetry={refresh} />
      </div>
    );
  }

  const pending = data.telegram_id === null;

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate("/users")}
          className="-ml-1 flex items-center gap-0.5 text-[17px] font-medium text-white/90 transition active:opacity-60"
        >
          <ChevronRight className="h-[18px] w-[18px] rotate-180" strokeWidth={2.4} />
          Назад
        </button>
        <button
          type="button"
          aria-label="Журнал пользователя"
          onClick={() => navigate(`/activity?user=${data.id}`)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.08] text-chrome-200 transition active:scale-95"
        >
          <Activity className="h-4 w-4" />
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="flex flex-col items-center pt-2 text-center"
      >
        <Avatar user={data} size="2xl" className="ring-2 ring-white/10" />
        <h1 className="mt-3 text-[24px] font-semibold leading-tight tracking-[-0.02em] text-white">
          {displayName(data)}
        </h1>
        {data.username && `@${data.username}` !== displayName(data) ? (
          <p className="mt-0.5 text-[14px] text-chrome-500">@{data.username}</p>
        ) : pending ? (
          <p className="mt-0.5 text-[14px] text-chrome-500">Ждёт первого входа в бота</p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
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

        <div className="mt-5 grid w-full max-w-[320px] grid-cols-3 gap-2">
          <ProfileAction icon={Send} label="Написать" onClick={writeToUser} />
          <ProfileAction
            icon={ShieldCheck}
            label="Роль"
            disabled={isSelf}
            onClick={() => setRoleSheetOpen(true)}
          />
          <ProfileAction icon={Ellipsis} label="Ещё" onClick={() => setMoreOpen(true)} />
        </div>
      </motion.div>

      <div className="mt-5 overflow-hidden rounded-[18px] bg-[#1c1c1e]">
        <InfoRow label="Telegram ID" value={data.telegram_id ?? "не привязан"} mono />
        <InfoRow label="В системе с" value={formatFullDate(data.created_at)} />
        <InfoRow
          label="Был в сети"
          value={data.last_seen_at ? relativeTime(data.last_seen_at) : "ни разу"}
        />
      </div>

      <div className="mt-2 overflow-hidden rounded-[18px] bg-[#1c1c1e]">
        <LinkRow
          icon={Users}
          label="Приглашённые"
          value={formatNumber(data.referrals_count)}
          onClick={() => setTab("invited")}
        />
        <LinkRow
          icon={Images}
          label="Работы"
          value={formatNumber(data.publications_count)}
          onClick={() => setTab("works")}
        />
        <LinkRow
          icon={CircleDollarSign}
          label="Начисления"
          value={formatMoney(data.earned_total)}
          onClick={() => setTab("earned")}
        />
        <LinkRow
          icon={Activity}
          label="Журнал"
          value={formatDate(data.last_seen_at, false)}
          onClick={() => setTab("journal")}
        />
      </div>

      {data.referrer ? (
        <Link
          to={`/users/${data.referrer.id}`}
          className="mt-2 flex items-center gap-3 rounded-[18px] bg-[#1c1c1e] px-4 py-3 transition active:scale-[0.99]"
        >
          <UserPlus className="h-4 w-4 shrink-0 text-chrome-500" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-chrome-500">Пригласил</p>
            <p className="truncate text-[15px] font-medium text-white">
              {displayName(data.referrer)}
            </p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-chrome-600" />
        </Link>
      ) : (
        <div className="mt-2 flex items-center gap-2.5 rounded-[18px] bg-[#1c1c1e] px-4 py-3 text-[13px] text-chrome-500">
          <Link2 className="h-4 w-4 shrink-0" />
          Без реферера
        </div>
      )}

      {data.role !== "NEW" ? (
        <CopyField
          value={data.referral_link}
          label="Реферальная ссылка"
          className="mt-2"
        />
      ) : null}

      <div className="no-scrollbar mt-5 flex gap-1.5 overflow-x-auto">
        {tabs.map((item) => {
          const active = tab === item.value;
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => setTab(item.value)}
              className={
                active
                  ? "shrink-0 whitespace-nowrap rounded-full bg-white px-3.5 py-[7px] text-[13px] font-medium text-black"
                  : "shrink-0 whitespace-nowrap rounded-full bg-[#1c1c1e] px-3.5 py-[7px] text-[13px] font-medium text-chrome-400 transition active:bg-[#232326]"
              }
            >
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

      <Sheet
        open={roleSheetOpen}
        onClose={() => setRoleSheetOpen(false)}
        title="Роль"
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
                className={
                  active
                    ? "flex w-full items-center gap-3 rounded-2xl bg-white/[0.07] px-4 py-3 text-left"
                    : "flex w-full items-center gap-3 rounded-2xl bg-[#2c2c2e] px-4 py-3 text-left transition active:bg-[#3a3a3c] disabled:opacity-50"
                }
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium text-white">
                    {savingRole === role ? "Сохраняем…" : roleLabel(role)}
                  </span>
                  <span className="mt-0.5 block text-[12px] leading-snug text-chrome-500">
                    {roleDescriptions[role]}
                  </span>
                </span>
                {active ? (
                  <Badge tone="success" dot>
                    Текущая
                  </Badge>
                ) : null}
              </button>
            );
          })}
        </div>
      </Sheet>

      <Sheet
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="Ещё"
        description={displayName(data)}
      >
        <div className="space-y-2">
          <button
            type="button"
            disabled={isSelf || blocking}
            onClick={() => void toggleBlock()}
            className="flex w-full items-center gap-3 rounded-2xl bg-[#2c2c2e] px-4 py-3.5 text-left transition active:bg-[#3a3a3c] disabled:opacity-40"
          >
            {data.is_blocked ? (
              <UserRoundCheck className="h-[18px] w-[18px] text-[#30d158]" />
            ) : (
              <Ban className="h-[18px] w-[18px] text-[#ff6961]" />
            )}
            <span className="flex-1 text-[15px] font-medium text-white">
              {data.is_blocked ? "Разблокировать" : "Заблокировать"}
            </span>
            {isSelf ? <span className="text-[12px] text-chrome-500">это вы</span> : null}
          </button>
          <button
            type="button"
            disabled={isSelf}
            onClick={() => {
              setMoreOpen(false);
              setConfirmDelete(true);
            }}
            className="flex w-full items-center gap-3 rounded-2xl bg-[#ff453a]/12 px-4 py-3.5 text-left transition active:bg-[#ff453a]/20 disabled:opacity-40"
          >
            <Trash2 className="h-[18px] w-[18px] text-[#ff6961]" />
            <span className="flex-1 text-[15px] font-medium text-[#ff6961]">Удалить профиль</span>
          </button>
        </div>
        {isSelf ? (
          <p className="mt-3 px-1 text-[12px] leading-snug text-chrome-500">
            Свой профиль изменить нельзя: роль назначается из другого админа.
          </p>
        ) : null}
      </Sheet>

      <ConfirmSheet
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void removeUser()}
        title="Удалить профиль?"
        message={`${displayName(data)} исчезнет из CRM навсегда.`}
        confirmLabel="Удалить"
        loading={deleting}
        danger
      />
    </div>
  );
}

function BackRow() {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => navigate("/users")}
      className="-ml-1 mb-4 flex items-center gap-0.5 text-[17px] font-medium text-white/90 transition active:opacity-60"
    >
      <ChevronRight className="h-[18px] w-[18px] rotate-180" strokeWidth={2.4} />
      Назад
    </button>
  );
}

function ProfileAction({
  icon: Icon,
  label,
  onClick,
  disabled,
}: {
  icon: typeof Send;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 rounded-2xl py-1 transition active:scale-95 disabled:opacity-40"
    >
      <span className="flex h-[54px] w-[54px] items-center justify-center rounded-full bg-[#1c1c1e]">
        <Icon className="h-[21px] w-[21px] text-white" strokeWidth={1.8} />
      </span>
      <span className="text-[12px] font-medium text-chrome-400">{label}</span>
    </button>
  );
}

function InfoRow({
  label,
  value,
  mono,
}: {
  label: string;
  value: string | number;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-white/[0.06] px-4 py-3 last:border-b-0">
      <span className="text-[15px] text-white">{label}</span>
      <span className={mono ? "font-mono text-[14px] text-chrome-400" : "text-[15px] text-chrome-400"}>
        {value}
      </span>
    </div>
  );
}

function LinkRow({
  icon: Icon,
  label,
  value,
  onClick,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 border-b border-white/[0.06] px-4 py-3 text-left transition last:border-b-0 active:bg-white/[0.04]"
    >
      <Icon className="h-[18px] w-[18px] shrink-0 text-chrome-500" strokeWidth={1.8} />
      <span className="flex-1 text-[15px] text-white">{label}</span>
      <span className="text-[15px] text-chrome-400">{value}</span>
      <ChevronRight className="h-4 w-4 shrink-0 text-chrome-600" />
    </button>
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
        title="Никого не пригласил"
        description="Появится, когда человек придёт по его ссылке."
      />
    );
  }
  return (
    <div className="space-y-2">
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
            ? "Комиссии по приглашённым появятся здесь."
            : "Сделок с этим пользователем пока нет."
        }
      />
    );
  }
  return (
    <div className="space-y-2">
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
        description="Отправленные работы появятся после публикации."
      />
    );
  }
  return (
    <div className="space-y-2">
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
    return <EmptyState icon={Activity} title="Журнал пуст" />;
  }
  return (
    <div>
      <ActivityFeed items={items} showUser={false} />
      <LoadMore hasMore={hasMore} loading={loadingMore} onClick={loadMore} total={total} />
    </div>
  );
}
