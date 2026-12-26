import { motion } from "framer-motion";
import { Activity, ChevronRight, Settings2, ShieldCheck, Users } from "lucide-react";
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
import { displayName, formatDate, formatFullDate, formatNumber, roleLabel } from "../../lib/format";
import { usePaged } from "../../lib/usePaged";
import { useAuth } from "../../store/AuthContext";

export function ProfilePage() {
  const { user, referralLink, roleTitle } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const isAdmin = user.role === "ADMIN";

  return (
    <div>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="liquid-card flex flex-col items-center py-5 text-center"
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
      </motion.div>

      <div className="mt-5 liquid-card overflow-hidden">
        <InfoRow label="Telegram ID" value={user.telegram_id ?? "не привязан"} mono />
        <InfoRow label="Роль" value={roleTitle || roleLabel(user.role)} />
        <InfoRow label="В системе с" value={formatFullDate(user.created_at)} />
      </div>

      <div className="mt-2 liquid-card overflow-hidden">
        {!isAdmin ? (
          <button
            type="button"
            onClick={() => navigate("/referral")}
            className="flex w-full items-center gap-3 border-b border-white/[0.06] px-4 py-3 text-left transition active:bg-white/[0.04]"
          >
            <Users className="h-[18px] w-[18px] shrink-0 text-chrome-500" strokeWidth={1.8} />
            <span className="flex-1 text-[15px] text-white">Приглашённые</span>
            <span className="text-[15px] text-chrome-400">
              {formatNumber(user.referrals_count)}
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-chrome-600" />
          </button>
        ) : null}
        {isAdmin ? (
          <Link
            to="/activity"
            className="flex w-full items-center gap-3 border-b border-white/[0.06] px-4 py-3 text-left transition active:bg-white/[0.04]"
          >
            <Activity className="h-[18px] w-[18px] shrink-0 text-chrome-500" strokeWidth={1.8} />
            <span className="flex-1 text-[15px] text-white">Журнал действий</span>
            <span className="text-[15px] text-chrome-400">
              {user.last_seen_at ? formatDate(user.last_seen_at, false) : "—"}
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-chrome-600" />
          </Link>
        ) : null}
        {isAdmin ? (
          <Link
            to="/settings"
            className="flex w-full items-center gap-3 px-4 py-3 text-left transition active:bg-white/[0.04]"
          >
            <Settings2 className="h-[18px] w-[18px] shrink-0 text-chrome-500" strokeWidth={1.8} />
            <span className="flex-1 text-[15px] text-white">Настройки</span>
            <ChevronRight className="h-4 w-4 shrink-0 text-chrome-600" />
          </Link>
        ) : null}
      </div>

      {!isAdmin ? <CopyField value={referralLink} label="Ваша ссылка" className="mt-2" /> : null}

      <MyActions />

      <div className="mt-6 flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-chrome-700">
        <img src={import.meta.env.BASE_URL+"metal/mark.webp"} width="32" height="24" alt="" />
        Web Relay
      </div>
    </div>
  );
}

function MyActions() {
  const { items, loading, error, refresh } = usePaged(
    (page) => api.myActivity(page, 20),
    "my-activity",
  );

  return (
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
