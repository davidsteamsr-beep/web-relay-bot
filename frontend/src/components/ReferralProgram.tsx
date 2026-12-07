import { motion } from "framer-motion";
import { ChevronRight, Link2, MousePointerClick, Percent, UserPlus, Users, Wallet } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { cn } from "../lib/cn";
import {
  displayName,
  formatDate,
  formatMoney,
  formatNumber,
  formatPercent,
} from "../lib/format";
import { useApi } from "../lib/useApi";
import {
  Avatar,
  Badge,
  Card,
  CopyField,
  EmptyState,
  ErrorState,
  ListSkeleton,
  PageHeader,
  SectionHeader,
} from "./ui";

export function ReferralProgram({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
}) {
  const navigate = useNavigate();
  const { data, loading, error, refresh } = useApi(() => api.myReferral(), []);

  return (
    <div>
      <PageHeader eyebrow={eyebrow} title={title} subtitle={subtitle} />

      {loading && !data ? (
        <div className="space-y-3">
          <div className="liquid-card h-40 animate-pulse" />
          <ListSkeleton rows={3} />
        </div>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : data ? (
        <div className="space-y-5">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="liquid-card relative overflow-hidden p-5"
          >
            <div className="pointer-events-none absolute -right-12 -top-14 h-36 w-36 rounded-full bg-white/[0.07] blur-2xl" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="label-caps">Ваша комиссия</p>
                <p className="chrome-text mt-2 flex items-baseline gap-1 text-[38px] font-semibold leading-none tracking-[-0.04em]">
                  {formatPercent(data.percent)}
                </p>
                <p className="mt-2 text-[11px] text-chrome-500">
                  с каждой сделки приглашённого менеджера
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.04]">
                <Percent className="h-4 w-4 text-chrome-300" />
              </span>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2">
              <MiniStat label="Переходы" value={formatNumber(data.clicks)} icon={MousePointerClick} />
              <MiniStat label="Приглашено" value={formatNumber(data.invited_total)} icon={Users} />
              <MiniStat label="Активны" value={formatNumber(data.invited_active)} icon={UserPlus} />
            </div>
          </motion.div>

          <Card className="p-4">
            <SectionHeader title="Ваша ссылка" />
            <CopyField value={data.referral_link} />
            <p className="mt-2.5 text-[10.5px] leading-relaxed text-chrome-600">
              Реферер фиксируется только при первом входе по ссылке. Повторно привязать пользователя
              нельзя — это защита от двойных начислений.
            </p>
          </Card>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="liquid-card p-4">
              <div className="flex items-center justify-between">
                <p className="text-[9.5px] uppercase tracking-[0.16em] text-chrome-600">Заработано</p>
                <Wallet className="h-3.5 w-3.5 text-chrome-600" />
              </div>
              <p className="stat-value mt-2 text-[20px]">{formatMoney(data.earned_total)}</p>
              <p className="mt-1 text-[10px] text-chrome-600">выплачено</p>
            </div>
            <div className="liquid-card p-4">
              <div className="flex items-center justify-between">
                <p className="text-[9.5px] uppercase tracking-[0.16em] text-chrome-600">В ожидании</p>
                <Wallet className="h-3.5 w-3.5 text-chrome-600" />
              </div>
              <p className="stat-value mt-2 text-[20px]">{formatMoney(data.pending_total)}</p>
              <p className="mt-1 text-[10px] text-chrome-600">{formatNumber(data.deals)} сделок</p>
            </div>
          </div>

          <section>
            <SectionHeader
              title="Приглашённые"
              action={<span className="text-[11px] text-chrome-600">{formatNumber(data.invited_total)}</span>}
            />
            {data.invited.length === 0 ? (
              <EmptyState
                icon={Link2}
                title="Пока никого"
                description="Отправьте ссылку коллегам — после первого входа по ней они появятся в списке."
              />
            ) : (
              <div className="space-y-2.5">
                {data.invited.map((user) => (
                  <div
                    key={user.id}
                    className="liquid-card flex items-center gap-3 p-3.5"
                  >
                    <Avatar user={user} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-white">{displayName(user)}</p>
                      <p className="mt-0.5 text-[10.5px] text-chrome-500">
                        {user.is_blocked ? "заблокирован · " : ""}
                        {formatNumber(user.deals_count)} сделок · с {formatDate(user.created_at, false)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[12.5px] font-semibold text-chrome-100">
                        {formatMoney(user.earned_for_referrer)}
                      </p>
                      <p className="text-[9.5px] text-chrome-600">ваша комиссия</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {data.earned_total > 0 || data.pending_total > 0 ? (
            <button
              type="button"
              onClick={() => navigate("/earnings")}
              className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-left transition hover:border-white/[0.16]"
            >
              <Wallet className="h-4 w-4 text-chrome-500" />
              <span className="flex-1 text-[12px] text-chrome-300">История начислений</span>
              <Badge tone={data.pending_total > 0 ? "warn" : "success"} dot>
                {data.pending_total > 0 ? "есть ожидающие" : "всё выплачено"}
              </Badge>
              <ChevronRight className="h-4 w-4 text-chrome-600" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function MiniStat({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof Users;
}) {
  return (
    <div className={cn("rounded-2xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5")}>
      <div className="flex items-center justify-between text-chrome-600">
        <p className="text-[9px] uppercase tracking-[0.14em]">{label}</p>
        <Icon className="h-3 w-3" />
      </div>
      <p className="mt-1 text-[16px] font-semibold text-white">{value}</p>
    </div>
  );
}
