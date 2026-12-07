import { motion } from "framer-motion";
import {
  Activity,
  ChevronRight,
  Copy,
  Send,
  Settings2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { ActivityFeed } from "../../components/ActivityFeed";
import {
  Avatar,
  Badge,
  CopyField,
  EmptyState,
  ErrorState,
  ListSkeleton,
  RoleBadge,
  SectionHeader,
} from "../../components/ui";
import { api } from "../../lib/api";
import {
  displayName,
  formatDate,
  formatFullDate,
  formatNumber,
  relativeTime,
  roleLabel,
} from "../../lib/format";
import { haptic, openTelegramLink } from "../../lib/telegram";
import { usePaged } from "../../lib/usePaged";
import { useAuth } from "../../store/AuthContext";
import { useToast } from "../../store/ToastContext";

export function ProfilePage() {
  const { user, referralLink, roleTitle, botUsername } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const { items, loading, error, refresh } = usePaged(
    (page) => api.myActivity(page, 20),
    "my-activity",
  );

  if (!user) return null;

  const isAdmin = user.role === "ADMIN";
  const isExecutor = user.role === "EXECUTOR";

  const copyLink = async () => {
    haptic("light");
    try {
      await navigator.clipboard.writeText(referralLink);
      toast.success("Ссылка скопирована");
    } catch {
      toast.error("Не удалось скопировать");
    }
  };

  return (
    <div>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="flex flex-col items-center pt-3 text-center"
      >
        <Avatar user={user} size="2xl" className="ring-2 ring-white/10" />
        <h1 className="mt-3 text-[24px] font-semibold leading-tight tracking-[-0.02em] text-white">
          {displayName(user)}
        </h1>
        {user.username && `@${user.username}` !== displayName(user) ? (
          <p className="mt-0.5 text-[14px] text-chrome-500">@{user.username}</p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
          <RoleBadge role={user.role} />
          {user.is_blocked ? (
            <Badge tone="danger" dot>
              Заблокирован
            </Badge>
          ) : null}
        </div>

        <div className="mt-5 grid w-full max-w-[320px] grid-cols-3 gap-2">
          <ProfileAction icon={Copy} label="Ссылка" onClick={() => void copyLink()} />
          <ProfileAction
            icon={Send}
            label="Бот"
            disabled={!botUsername}
            onClick={() => botUsername && openTelegramLink(`https://t.me/${botUsername}`)}
          />
          <ProfileAction
            icon={isAdmin ? Settings2 : Users}
            label={isAdmin ? "Настройки" : "Рефералы"}
            onClick={() => navigate(isAdmin ? "/settings" : "/referral")}
          />
        </div>
      </motion.div>

      <div className="mt-5 overflow-hidden rounded-[18px] bg-[#1c1c1e]">
        <InfoRow label="Telegram ID" value={user.telegram_id ?? "не привязан"} mono />
        <InfoRow label="Роль" value={roleTitle || roleLabel(user.role)} />
        <InfoRow label="В системе с" value={formatFullDate(user.created_at)} />
        <InfoRow
          label="Был в сети"
          value={user.last_seen_at ? relativeTime(user.last_seen_at) : "ни разу"}
        />
      </div>

      <div className="mt-2 overflow-hidden rounded-[18px] bg-[#1c1c1e]">
        <button
          type="button"
          onClick={() => navigate(isAdmin ? "/referrals" : "/referral")}
          className="flex w-full items-center gap-3 border-b border-white/[0.06] px-4 py-3 text-left transition active:bg-white/[0.04]"
        >
          <Users className="h-[18px] w-[18px] shrink-0 text-chrome-500" strokeWidth={1.8} />
          <span className="flex-1 text-[15px] text-white">Приглашённые</span>
          <span className="text-[15px] text-chrome-400">
            {formatNumber(user.referrals_count)}
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-chrome-600" />
        </button>
        {isAdmin ? (
          <Link
            to="/activity"
            className="flex w-full items-center gap-3 px-4 py-3 text-left transition active:bg-white/[0.04]"
          >
            <Activity className="h-[18px] w-[18px] shrink-0 text-chrome-500" strokeWidth={1.8} />
            <span className="flex-1 text-[15px] text-white">Журнал действий</span>
            <span className="text-[15px] text-chrome-400">
              {user.last_seen_at ? formatDate(user.last_seen_at, false) : "—"}
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-chrome-600" />
          </Link>
        ) : null}
      </div>

      <CopyField value={referralLink} label="Ваша ссылка" className="mt-2" />

      <section className="mt-5">
        <SectionHeader title="Мои действия" />
        {loading ? (
          <ListSkeleton rows={4} />
        ) : error ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : items.length === 0 ? (
          <EmptyState icon={Activity} title="Пока пусто" />
        ) : (
          <ActivityFeed items={items} showUser={false} />
        )}
      </section>

      <div className="mt-6 flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-chrome-700">
        <ShieldCheck className="h-3 w-3" />
        secure session
      </div>
    </div>
  );
}

function ProfileAction({
  icon: Icon,
  label,
  onClick,
  disabled,
}: {
  icon: typeof Copy;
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
