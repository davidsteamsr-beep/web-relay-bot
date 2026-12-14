import { motion } from "framer-motion";
import { ArrowUpRight, CircleDollarSign, Images, Users, Wallet } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import {
  ErrorState,
  MetricRail,
  PageHeader,
  SectionHeader,
} from "../../components/ui";
import { formatMoney, formatNumber } from "../../lib/format";
import { api } from "../../lib/api";
import { useApi } from "../../lib/useApi";

export function AdminDashboard() {
  const navigate = useNavigate();
  const { data, loading, error, refresh } = useApi(() => api.adminDashboard(), []);

  const today = new Date().toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const weeklyActions = data?.weekly.reduce((sum, point) => sum + (point.actions ?? 0), 0) ?? 0;
  const actionPeak = data?.weekly.reduce((peak, point) => Math.max(peak, point.actions ?? 0), 0) ?? 0;

  return (
    <div>
      <PageHeader subtitle={today.charAt(0).toUpperCase() + today.slice(1)} />

      {loading && !data ? (
        <div className="space-y-4">
          <div className="liquid-card h-52 animate-pulse" />
          <div className="liquid-card h-[168px] animate-pulse" />
        </div>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : data ? (
        <div className="space-y-5">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="liquid-card relative overflow-hidden p-5"
          >
            <div className="pointer-events-none absolute -right-16 -top-24 h-48 w-48 rounded-full bg-white/[0.07] blur-[64px]" />
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium text-chrome-500">Начислено рефералам</p>
                <p className="stat-value mt-1.5 text-[40px] leading-none">
                  {formatMoney(data.totals.accrued_total)}
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-white/[0.12] px-2.5 py-1 text-[11px] font-semibold text-chrome-300">
                {data.totals.referral_percent}% ставка
              </span>
            </div>
            <p className="mt-2 text-[12.5px] text-chrome-500">
              {formatMoney(data.totals.paid_total)} выплачено
              <span className="px-1.5 text-chrome-800">·</span>
              {formatMoney(data.totals.pending_total)} в ожидании
            </p>

            <div className="mt-4">
              <div className="flex items-baseline justify-between">
                <p className="text-[11.5px] font-medium text-chrome-500">Активность за 7 дней</p>
                <p className="text-[11.5px] font-semibold text-chrome-300">
                  {weeklyActions > 0 ? weeklyActions : "—"}
                </p>
              </div>

              <div className="mt-2.5 grid grid-cols-7 gap-1.5">
                {data.weekly.map((point, index) => {
                  const value = point.actions ?? 0;
                  const ratio = actionPeak ? value / actionPeak : 0;
                  const isToday = index === data.weekly.length - 1;
                  return (
                    <div key={point.label} className="flex flex-col items-center gap-1.5">
                      <div
                        style={{
                          backgroundColor: value
                            ? `rgba(255,255,255,${0.16 + Math.pow(ratio, 0.6) * 0.56})`
                            : "rgba(255,255,255,0.045)",
                        }}
                        className="h-7 w-full rounded-[5px]"
                      />
                      <span
                        className={`text-[9.5px] uppercase leading-none tracking-[0.06em] ${
                          isToday ? "text-chrome-300" : "text-chrome-700"
                        }`}
                      >
                        {point.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>

          <MetricRail
            items={[
              {
                label: "Пользователи",
                value: formatNumber(data.totals.users),
                hint: `${data.totals.managers} мен. · ${data.totals.executors} исп.`,
                icon: Users,
                onClick: () => navigate("/users"),
              },
              {
                label: "Работы",
                value: formatNumber(data.totals.publications),
                hint: "в канале",
                icon: Images,
                onClick: () => navigate("/publications"),
              },
              {
                label: "Сделки",
                value: formatNumber(data.totals.deals),
                hint: `${data.totals.invited} приглашённых`,
                icon: CircleDollarSign,
                onClick: () => navigate("/referrals"),
              },
              {
                label: "Переходы",
                value: formatNumber(data.totals.referral_clicks),
                hint: "по ссылкам",
                icon: ArrowUpRight,
              },
            ]}
          />

          <section>
            <SectionHeader
              title="Быстрые действия"
              action={
                <Link
                  to="/more"
                  className="flex items-center gap-1 text-[13px] font-medium text-chrome-400 transition hover:text-white"
                >
                  Ещё <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            <div className="liquid-card overflow-hidden p-0">
              <Link
                to="/users"
                className="flex items-center gap-3 px-4 py-3.5 transition active:bg-white/[0.04]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.07]">
                  <Users className="h-[17px] w-[17px] text-chrome-100" strokeWidth={1.9} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-white">Пользователи</span>
                  <span className="block truncate text-[12px] text-chrome-500">Роли и доступ</span>
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-chrome-600" />
              </Link>
              <div className="hairline ml-16" />
              <Link
                to="/referrals"
                className="flex items-center gap-3 px-4 py-3.5 transition active:bg-white/[0.04]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.07]">
                  <Wallet className="h-[17px] w-[17px] text-chrome-100" strokeWidth={1.9} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-white">Начисления</span>
                  <span className="block truncate text-[12px] text-chrome-500">Сделки и выплаты</span>
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-chrome-600" />
              </Link>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
