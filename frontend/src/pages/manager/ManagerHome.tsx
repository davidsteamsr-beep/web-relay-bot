import { motion } from "framer-motion";
import {
  ArrowUpRight,
  CircleDollarSign,
  Link2,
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
import { displayName, formatMoney, formatNumber, greeting, plural } from "../../lib/format";
import { useApi } from "../../lib/useApi";
import { useAuth } from "../../store/AuthContext";

export function ManagerHome() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error, refresh } = useApi(() => api.managerDashboard(), []);

  return (
    <div>
      <PageHeader
        eyebrow="Кабинет менеджера"
        title={`${greeting()}, ${user?.first_name || "друг"}`}
        subtitle="Ваши сделки, комиссии и приглашённые менеджеры"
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
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="liquid-card relative overflow-hidden p-5"
          >
            <div className="pointer-events-none absolute -right-12 -top-16 h-40 w-40 rounded-full bg-white/[0.07] blur-2xl" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="label-caps">Заработано на рефералах</p>
                <p className="chrome-text mt-2 text-[36px] font-semibold leading-none tracking-[-0.04em]">
                  {formatMoney(data.earned)}
                </p>
                <p className="mt-2 text-[11px] text-chrome-500">
                  В ожидании {formatMoney(data.pending)} · {formatNumber(data.deals)} выплат
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.04]">
                <Wallet className="h-4 w-4 text-chrome-300" />
              </span>
            </div>
            <div className="mt-4">
              <SilverChart
                data={data.weekly}
                primaryKey="earnings"
                primaryLabel="Комиссии"
                height={118}
                money
              />
            </div>
            <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-chrome-600">
              Выплаты за 7 дней
            </p>
          </motion.div>

          <div className="grid grid-cols-2 gap-2.5">
            <StatCard
              label="Приглашено"
              value={formatNumber(data.invited_total)}
              hint={`${formatNumber(data.invited_active)} активны`}
              icon={Users}
              delay={0.05}
              onClick={() => navigate("/referral")}
            />
            <StatCard
              label="Переходы"
              value={formatNumber(data.referral_clicks)}
              hint="по вашей ссылке"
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
              title="Реферальная ссылка"
              action={
                <Link
                  to="/referral"
                  className="flex items-center gap-1 text-[11px] font-medium text-chrome-400 transition hover:text-white"
                >
                  Подробнее <ArrowUpRight className="h-3 w-3" />
                </Link>
              }
            />
            <CopyField value={data.referral_link} label="Личная ссылка" />
          </section>

          <section>
            <SectionHeader
              title="Последние начисления"
              action={
                <Link
                  to="/earnings"
                  className="flex items-center gap-1 text-[11px] font-medium text-chrome-400 transition hover:text-white"
                >
                  Все <ArrowUpRight className="h-3 w-3" />
                </Link>
              }
            />
            {data.recent_earnings.length ? (
              <div className="space-y-2.5">
                {data.recent_earnings.map((earning) => (
                  <div key={earning.id} className="liquid-card flex items-center gap-3 p-3.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.07] bg-white/[0.03]">
                      <CircleDollarSign className="h-4 w-4 text-chrome-400" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium text-chrome-100">
                        {earning.invited_user ? displayName(earning.invited_user) : "Приглашённый"}
                      </p>
                      <p className="truncate text-[10px] text-chrome-600">
                        {earning.deal_code} · {earning.percent}%
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[13px] font-semibold text-white">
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
                description="Пригласите менеджеров — процент начисляется автоматически после каждой сделки."
                action={
                  <Button size="sm" variant="ghost" onClick={() => navigate("/referral")}>
                    Поделиться ссылкой
                  </Button>
                }
              />
            )}
          </section>

          <div className="flex items-center gap-2.5 rounded-2xl border border-white/[0.05] bg-white/[0.012] p-3.5">
            <Link2 className="h-4 w-4 shrink-0 text-chrome-500" />
            <p className="text-[10.5px] leading-relaxed text-chrome-500">
              {plural(data.deals, "Выплата", "Выплаты", "Выплат")} рассчитаны по ставке на момент
              сделки. Спорные случаи решает администратор.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
