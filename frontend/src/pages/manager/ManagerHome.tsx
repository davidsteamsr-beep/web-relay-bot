import { motion } from "framer-motion";
import {
  ArrowUpRight,
  CircleDollarSign,
  MousePointerClick,
  Users,
  Wallet,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { SilverChart } from "../../components/SilverChart";
import {
  Badge,
  Button,
  CopyField,
  EmptyState,
  ErrorState,
  PageHeader,
  SectionHeader,
  StatCard,
} from "../../components/ui";
import { api } from "../../lib/api";
import { displayName, formatMoney, formatNumber, greeting } from "../../lib/format";
import { useApi } from "../../lib/useApi";
import { useAuth } from "../../store/AuthContext";

export function ManagerHome() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error, refresh } = useApi(() => api.managerDashboard(), []);

  return (
    <div>
      <PageHeader
        title={`${greeting()}, ${user?.first_name || "друг"}`}
        subtitle="Сделки и комиссии"
      />

      {loading && !data ? (
        <div className="space-y-3">
          <div className="liquid-card h-52 animate-pulse" />
          <div className="grid grid-cols-2 gap-2.5">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="liquid-card h-24 animate-pulse" />
            ))}
          </div>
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
            <p className="text-[13px] text-chrome-500">Заработано</p>
            <p className="stat-value mt-1 text-[38px] leading-none">{formatMoney(data.earned)}</p>
            <p className="mt-1.5 text-[13px] text-chrome-500">
              {formatMoney(data.pending)} в ожидании
            </p>

            <div className="mt-4">
              <SilverChart
                data={data.weekly}
                primaryKey="earnings"
                primaryLabel="Комиссии"
                height={112}
                money
              />
            </div>
            <p className="mt-1 text-[12px] text-chrome-600">Выплаты за 7 дней</p>
          </motion.div>

          <div className="grid grid-cols-2 gap-2.5">
            <StatCard
              label="Приглашено"
              value={formatNumber(data.invited_total)}
              hint={`активных: ${formatNumber(data.invited_active)}`}
              icon={Users}
              delay={0.05}
              onClick={() => navigate("/referral")}
            />
            <StatCard
              label="Переходы"
              value={formatNumber(data.referral_clicks)}
              hint="по ссылке"
              icon={MousePointerClick}
              delay={0.1}
            />
            <StatCard
              label="Сделки"
              value={formatNumber(data.deals)}
              hint="по приглашённым"
              icon={CircleDollarSign}
              delay={0.15}
              onClick={() => navigate("/earnings")}
            />
            <StatCard
              label="Свои сделки"
              value={formatNumber(data.own_deals)}
              hint="как участник"
              icon={CircleDollarSign}
              delay={0.2}
            />
          </div>

          <section>
            <SectionHeader
              title="Ваша ссылка"
              action={
                <Link
                  to="/referral"
                  className="flex items-center gap-1 text-[13px] font-medium text-chrome-400 transition active:text-white"
                >
                  Подробнее <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            <CopyField value={data.referral_link} />
          </section>

          <section>
            <SectionHeader
              title="Последние начисления"
              action={
                <Link
                  to="/earnings"
                  className="flex items-center gap-1 text-[13px] font-medium text-chrome-400 transition active:text-white"
                >
                  Все <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            {data.recent_earnings.length ? (
              <div className="overflow-hidden rounded-[18px] bg-[#1c1c1e]">
                {data.recent_earnings.map((earning) => (
                  <div
                    key={earning.id}
                    className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-3 last:border-b-0"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.07]">
                      <CircleDollarSign className="h-4 w-4 text-chrome-300" strokeWidth={1.9} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium text-white">
                        {earning.invited_user ? displayName(earning.invited_user) : "Приглашённый"}
                      </p>
                      <p className="truncate text-[12px] text-chrome-500">
                        {earning.deal_code} · {earning.percent}%
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <p className="text-[15px] font-semibold text-white">
                        {formatMoney(earning.amount)}
                      </p>
                      <Badge tone={earning.status === "PAID" ? "success" : "warn"} dot>
                        {earning.status === "PAID" ? "выплачено" : "ожидает"}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Wallet}
                title="Комиссий пока нет"
                description="Пригласите человека — процент начислится после сделки."
                action={
                  <Button size="sm" variant="ghost" onClick={() => navigate("/referral")}>
                    Поделиться ссылкой
                  </Button>
                }
              />
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
