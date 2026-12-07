import { motion } from "framer-motion";
import {
  Activity,
  ChevronRight,
  Link2,
  Send,
  Settings2,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { ActivityFeed } from "../../components/ActivityFeed";
import {
  Avatar,
  Badge,
  Card,
  CopyField,
  EmptyState,
  ErrorState,
  ListSkeleton,
  PageHeader,
  RoleBadge,
  SectionHeader,
} from "../../components/ui";
import { api } from "../../lib/api";
import {
  displayName,
  formatDate,
  formatFullDate,
  formatNumber,
  roleLabel,
} from "../../lib/format";
import { openTelegramLink } from "../../lib/telegram";
import { usePaged } from "../../lib/usePaged";
import { useAuth } from "../../store/AuthContext";

export function ProfilePage() {
  const { user, referralLink, roleTitle, botUsername } = useAuth();
  const navigate = useNavigate();
  const { items, loading, error, refresh } = usePaged(
    (page) => api.myActivity(page, 20),
    "my-activity",
  );

  if (!user) return null;

  const isAdmin = user.role === "ADMIN";
  const isExecutor = user.role === "EXECUTOR";

  return (
    <div>
      <PageHeader eyebrow="Аккаунт" title="Профиль" subtitle="Ваши данные и действия" />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="liquid-card p-5"
      >
        <div className="flex items-center gap-4">
          <Avatar user={user} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[18px] font-semibold tracking-[-0.02em] text-white">
              {displayName(user)}
            </p>
            <p className="mt-0.5 truncate text-[11.5px] text-chrome-500">
              {user.username ? `@${user.username}` : `Telegram ID ${user.telegram_id}`}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <RoleBadge role={user.role} />
              {user.is_blocked ? (
                <Badge tone="danger" dot>
                  Заблокирован
                </Badge>
              ) : (
                <Badge tone="success" dot>
                  Активен
                </Badge>
              )}
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
            <p className="text-[9px] uppercase tracking-[0.16em] text-chrome-600">Telegram ID</p>
            <p className="mt-1 truncate font-mono text-[12px] text-chrome-200">{user.telegram_id}</p>
          </div>
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
            <p className="text-[9px] uppercase tracking-[0.16em] text-chrome-600">В системе с</p>
            <p className="mt-1 text-[12px] text-chrome-200">{formatFullDate(user.created_at)}</p>
          </div>
        </div>
        <p className="mt-2 text-[10px] text-chrome-700">
          Последний визит: {user.last_seen_at ? formatDate(user.last_seen_at) : "—"} · роль:{" "}
          {roleTitle || roleLabel(user.role)}
        </p>
      </motion.div>

      <Card className="mt-3 p-4">
        <SectionHeader title="Реферальная ссылка" />
        <CopyField value={referralLink} />
        <div className="mt-3 flex items-center justify-between text-[10.5px] text-chrome-600">
          <span className="flex items-center gap-1.5">
            <Link2 className="h-3.5 w-3.5" />
            {formatNumber(user.referrals_count)} приглашённых
          </span>
          <button
            type="button"
            onClick={() => navigate(isExecutor ? "/referral" : isAdmin ? "/referrals" : "/referral")}
            className="flex items-center gap-1 font-medium text-chrome-300 transition hover:text-white"
          >
            Открыть <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </Card>

      {botUsername ? (
        <button
          type="button"
          onClick={() => openTelegramLink(`https://t.me/${botUsername}`)}
          className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-left transition hover:border-white/[0.16]"
        >
          <Send className="h-4 w-4 text-chrome-500" />
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-medium text-chrome-100">Открыть бота</p>
            <p className="truncate text-[10.5px] text-chrome-600">@{botUsername}</p>
          </div>
          <ChevronRight className="h-4 w-4 text-chrome-600" />
        </button>
      ) : null}

      {isAdmin ? (
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <Link
            to="/activity"
            className="liquid-card flex items-center gap-2.5 p-3.5 transition hover:border-white/[0.16]"
          >
            <Activity className="h-4 w-4 text-chrome-400" />
            <span className="text-[12px] font-medium text-chrome-100">Журнал</span>
          </Link>
          <Link
            to="/settings"
            className="liquid-card flex items-center gap-2.5 p-3.5 transition hover:border-white/[0.16]"
          >
            <Settings2 className="h-4 w-4 text-chrome-400" />
            <span className="text-[12px] font-medium text-chrome-100">Настройки</span>
          </Link>
        </div>
      ) : null}

      <section className="mt-5">
        <SectionHeader title="Мои действия" />
        {loading ? (
          <ListSkeleton rows={4} />
        ) : error ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="Пока пусто"
            description="Здесь появится история ваших входов и действий в системе."
          />
        ) : (
          <ActivityFeed items={items} showUser={false} />
        )}
      </section>

      <div className="mt-5 flex items-center justify-center gap-1.5 text-[9px] uppercase tracking-[0.24em] text-chrome-700">
        <ShieldCheck className="h-3 w-3" />
        WEB RELAY · secure session
      </div>
    </div>
  );
}
