import { motion } from "framer-motion";
import { ChevronRight, Link2, Percent, Wallet } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import {
  displayName,
  formatDate,
  formatMoney,
  formatNumber,
  formatPercent,
  plural,
} from "../lib/format";
import { useApi } from "../lib/useApi";
import {
  Avatar,
  Badge,
  CopyField,
  EmptyState,
  ErrorState,
  ListSkeleton,
  PageHeader,
  SectionHeader,
} from "./ui";

export function ReferralProgram({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  const navigate = useNavigate();
  const { data, loading, error, refresh } = useApi(() => api.myReferral(), []);

  return (
    <div>
      <PageHeader title={title} subtitle={subtitle} />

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
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="liquid-card p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[13px] text-chrome-500">Ваша комиссия</p>
                <p className="stat-value mt-1 text-[42px] leading-none">
                  {formatPercent(data.percent)}
                </p>
                <p className="mt-1.5 text-[13px] text-chrome-500">с каждой сделки</p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.07]">
                <Percent className="h-4 w-4 text-chrome-200" strokeWidth={1.9} />
              </span>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2">
              <MiniStat label="Переходы" value={formatNumber(data.clicks)} />
              <MiniStat label="Приглашено" value={formatNumber(data.invited_total)} />
              <MiniStat label="Активны" value={formatNumber(data.invited_active)} />
            </div>
          </motion.div>

          <div>
            <SectionHeader title="Ваша ссылка" />
            <CopyField value={data.referral_link} />
            <p className="mt-2 px-1 text-[12px] leading-snug text-chrome-600">
              Реферер фиксируется при первом входе по ссылке.
            </p>
          </div>

          <div className="overflow-hidden rounded-[18px] bg-[#1c1c1e]">
            <div className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-3">
              <Wallet className="h-[18px] w-[18px] shrink-0 text-chrome-500" strokeWidth={1.8} />
              <span className="flex-1 text-[15px] text-white">Заработано</span>
              <span className="text-[15px] font-medium text-[#30d158]">
                {formatMoney(data.earned_total)}
              </span>
            </div>
            <div className="flex items-center gap-3 px-4 py-3">
              <Wallet className="h-[18px] w-[18px] shrink-0 text-chrome-500" strokeWidth={1.8} />
              <span className="flex-1 text-[15px] text-white">В ожидании</span>
              <span className="text-[15px] font-medium text-[#ffd60a]">
                {formatMoney(data.pending_total)}
              </span>
            </div>
          </div>

          <section>
            <SectionHeader
              title="Приглашённые"
              action={<span className="text-[13px] text-chrome-500">{formatNumber(data.invited_total)}</span>}
            />
            {data.invited.length === 0 ? (
              <EmptyState
                icon={Link2}
                title="Пока никого"
                description="Отправьте ссылку — после первого входа человек появится здесь."
              />
            ) : (
              <div className="overflow-hidden rounded-[18px] bg-[#1c1c1e]">
                {data.invited.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-3 last:border-b-0"
                  >
                    <Avatar user={user} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium text-white">{displayName(user)}</p>
                      <p className="mt-0.5 text-[12px] text-chrome-500">
                        {user.is_blocked ? "заблокирован · " : ""}
                        {plural(user.deals_count, "сделка", "сделки", "сделок")} · с{" "}
                        {formatDate(user.created_at, false)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[14px] font-semibold text-white">
                        {formatMoney(user.earned_for_referrer)}
                      </p>
                      <p className="text-[11px] text-chrome-500">комиссия</p>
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
              className="flex w-full items-center gap-3 rounded-[18px] bg-[#1c1c1e] px-4 py-3.5 text-left transition active:bg-[#232326]"
            >
              <Wallet className="h-[18px] w-[18px] shrink-0 text-chrome-500" strokeWidth={1.8} />
              <span className="flex-1 text-[15px] text-white">История начислений</span>
              <Badge tone={data.pending_total > 0 ? "warn" : "success"} dot>
                {data.pending_total > 0 ? "ожидают" : "выплачено"}
              </Badge>
              <ChevronRight className="h-4 w-4 shrink-0 text-chrome-600" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/[0.06] px-3 py-2.5">
      <p className="truncate text-[11px] text-chrome-500">{label}</p>
      <p className="mt-1 text-[17px] font-semibold text-white">{value}</p>
    </div>
  );
}
