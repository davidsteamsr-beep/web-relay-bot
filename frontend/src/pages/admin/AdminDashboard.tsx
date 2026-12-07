import { motion } from "framer-motion";
import { ArrowUpRight, CircleDollarSign, Images, Users, Wallet } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { SilverChart } from "../../components/SilverChart";
import {
  Badge,
  ErrorState,
  PageHeader,
  SectionHeader,
  StatCard,
} from "../../components/ui";
import { formatMoney, formatNumber, greeting } from "../../lib/format";
import { api } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import { useAuth } from "../../store/AuthContext";

export function AdminDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error, refresh } = useApi(() => api.adminDashboard(), []);

  const today = new Date().toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div>
      <PageHeader
        title={`${greeting()}, ${user?.first_name || "администратор"}`}
        subtitle={today.charAt(0).toUpperCase() + today.slice(1)}
        right={
          <Badge tone="silver" dot>
            {data?.totals.referral_percent ?? 10}%
          </Badge>
        }
      />

      {loading && !data ? (
        <div className="space-y-4">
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
            className="liquid-card relative overflow-hidden p-5"
          >
            <div className="pointer-events-none absolute -right-16 -top-20 h-44 w-44 rounded-full bg-white/[0.06] blur-3xl" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[13px] font-medium text-chrome-500">Начислено рефералам</p>
                <p className="mt-1.5 text-[40px] font-semibold leading-none tracking-[-0.04em] text-white">
                  {formatMoney(data.totals.accrued_total)}
                </p>
                <p className="mt-2 text-[13px] text-chrome-500">
                  {formatMoney(data.totals.paid_total)} выплачено · {formatMoney(data.totals.pending_total)} в ожидании
                </p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.08]">
                <Wallet className="h-4 w-4 text-chrome-200" strokeWidth={1.9} />
              </span>
            </div>

            <div className="mt-3">
              <SilverChart
                data={data.weekly}
                primaryKey="actions"
                primaryLabel="Действия"
                secondaryKey="registrations"
                secondaryLabel="Регистрации"
                height={126}
              />
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] text-chrome-500">
              <span>7 дней</span>
              <span className="flex items-center gap-3">
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-white" /> Действия
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-chrome-600" /> Регистрации
                </span>
              </span>
            </div>
          </motion.div>

          <div className="grid grid-cols-2 gap-2.5">
            <StatCard
              label="Пользователи"
              value={formatNumber(data.totals.users)}
              hint={`${data.totals.managers} мен. · ${data.totals.executors} исп.`}
              icon={Users}
              delay={0.04}
              onClick={() => navigate("/users")}
            />
            <StatCard
              label="Работы"
              value={formatNumber(data.totals.publications)}
              hint="в канале"
              icon={Images}
              delay={0.08}
              onClick={() => navigate("/publications")}
            />
            <StatCard
              label="Сделки"
              value={formatNumber(data.totals.deals)}
              hint={`${data.totals.invited} приглашённых`}
              icon={CircleDollarSign}
              delay={0.12}
              onClick={() => navigate("/referrals")}
            />
            <StatCard
              label="Переходы"
              value={formatNumber(data.totals.referral_clicks)}
              hint="по ссылкам"
              icon={ArrowUpRight}
              delay={0.16}
            />
          </div>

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
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                to="/users"
                className="liquid-card flex items-center gap-3 p-3.5 transition hover:bg-[#232326] active:scale-[0.99]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.07]">
                  <Users className="h-[18px] w-[18px] text-chrome-100" strokeWidth={1.9} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-white">Пользователи</span>
                  <span className="block truncate text-[12px] text-chrome-500">Роли и доступ</span>
                </span>
              </Link>
              <Link
                to="/referrals"
                className="liquid-card flex items-center gap-3 p-3.5 transition hover:bg-[#232326] active:scale-[0.99]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.07]">
                  <CircleDollarSign className="h-[18px] w-[18px] text-chrome-100" strokeWidth={1.9} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-white">Начисления</span>
                  <span className="block truncate text-[12px] text-chrome-500">Сделки и выплаты</span>
                </span>
              </Link>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
