import { motion } from "framer-motion";
import {
  Activity,
  ArrowUpRight,
  CircleDollarSign,
  Images,
  Settings2,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { SilverChart } from "../../components/SilverChart";
import { ActivityFeed } from "../../components/ActivityFeed";
import {
  Badge,
  Card,
  ErrorState,
  ListSkeleton,
  PageHeader,
  SectionHeader,
  StatCard,
} from "../../components/ui";
import { formatMoney, formatNumber, formatPercent, greeting } from "../../lib/format";
import { api } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import { useAuth } from "../../store/AuthContext";

const quickActions = [
  { to: "/users", label: "Пользователи", hint: "Роли и доступ", icon: Users },
  { to: "/referrals", label: "Начисление", hint: "Сделки и выплаты", icon: CircleDollarSign },
  { to: "/activity", label: "Журнал", hint: "Все действия", icon: Activity },
  { to: "/settings", label: "Настройки", hint: "Процент рефералки", icon: Settings2 },
];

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
        eyebrow="Панель управления"
        title={`${greeting()}, ${user?.first_name || "администратор"}`}
        subtitle={today.charAt(0).toUpperCase() + today.slice(1)}
        right={
          <Badge tone="silver" dot>
            {data?.totals.referral_percent ?? 10}% ставка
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
        <div className="space-y-6">
          {/* Hero */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="liquid-card relative overflow-hidden p-5"
          >
            <div className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-white/[0.06] blur-2xl" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="label-caps">Начислено рефералам</p>
                <p className="chrome-text mt-2 text-[38px] font-semibold leading-none tracking-[-0.04em]">
                  {formatMoney(data.totals.accrued_total)}
                </p>
                <p className="mt-2 text-[11px] text-chrome-500">
                  Выплачено {formatMoney(data.totals.paid_total)} · в ожидании{" "}
                  {formatMoney(data.totals.pending_total)}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.04]">
                <Wallet className="h-4 w-4 text-chrome-300" />
              </span>
            </div>

            <div className="mt-4">
              <SilverChart
                data={data.weekly}
                primaryKey="actions"
                primaryLabel="Действия"
                secondaryKey="registrations"
                secondaryLabel="Регистрации"
                height={132}
              />
            </div>
            <div className="mt-1 flex items-center justify-between text-[10px] uppercase tracking-[0.16em] text-chrome-600">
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

          {/* Totals */}
          <div className="grid grid-cols-2 gap-2.5">
            <StatCard
              label="Пользователи"
              value={formatNumber(data.totals.users)}
              hint={`${data.totals.managers} менеджеров · ${data.totals.executors} исполнителей`}
              icon={Users}
              delay={0.04}
              onClick={() => navigate("/users")}
            />
            <StatCard
              label="Работы"
              value={formatNumber(data.totals.publications)}
              hint="опубликовано в канал"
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
              hint="по реферальным ссылкам"
              icon={ArrowUpRight}
              delay={0.16}
            />
          </div>

          {/* Quick actions */}
          <section>
            <SectionHeader title="Быстрые действия" />
            <div className="grid grid-cols-2 gap-2.5">
              {quickActions.map((action, index) => {
                const Icon = action.icon;
                return (
                  <motion.div
                    key={action.to}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.18 + index * 0.04, duration: 0.4 }}
                  >
                    <Link
                      to={action.to}
                      className="liquid-card flex items-center gap-3 p-3.5 transition hover:border-white/[0.16] active:scale-[0.99]"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-gradient-to-b from-white/[0.08] to-transparent">
                        <Icon className="h-4 w-4 text-chrome-200" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[12.5px] font-medium text-white">
                          {action.label}
                        </span>
                        <span className="block truncate text-[10px] text-chrome-600">
                          {action.hint}
                        </span>
                      </span>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          </section>

          {/* System state */}
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-chrome-400" />
                <div>
                  <p className="text-[12.5px] font-medium text-chrome-100">Публикация в канал</p>
                  <p className="text-[10.5px] text-chrome-600">
                    {data.totals.channel_configured
                      ? "Канал подключён — исполнители могут отправлять работы"
                      : "Канал не настроен — задайте CHANNEL_ID в конфигурации"}
                  </p>
                </div>
              </div>
              <Badge tone={data.totals.channel_configured ? "success" : "warn"} dot>
                {data.totals.channel_configured ? "Онлайн" : "Отключено"}
              </Badge>
            </div>
          </Card>

          {/* Recent activity */}
          <section>
            <SectionHeader
              title="Последние события"
              action={
                <Link
                  to="/activity"
                  className="flex items-center gap-1 text-[11px] font-medium text-chrome-400 transition hover:text-white"
                >
                  Весь журнал <ArrowUpRight className="h-3 w-3" />
                </Link>
              }
            />
            {data.recent_activity.length ? (
              <ActivityFeed items={data.recent_activity} />
            ) : (
              <ListSkeleton rows={2} />
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
