import { Metal, Counter } from "../../components/Studio";
import { ActivityFeed } from "../../components/ActivityFeed";
import { motion } from "framer-motion";
import { ArrowUpRight, BarChart3, Images, Link2, Phone, Target, Users } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import {
  ErrorState,
  MetricRail,
  PageHeader,
  SectionHeader,
} from "../../components/ui";
import { formatNumber, plural } from "../../lib/format";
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
            transition={{ duration: 0.23, ease: [0.22, 1, 0.36, 1] }}
            className="studio-hero liquid-card relative overflow-hidden p-5"
          >
            <div className="pointer-events-none absolute -right-16 -top-24 h-48 w-48 rounded-full bg-white/[0.07] blur-[64px]" />
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium text-chrome-500">Лиды в работе</p>
                <p className="stat-value mt-1.5 text-[40px] leading-none">
                  <Counter value={data.totals.leads_active}/>
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-white/[0.12] px-2.5 py-1 text-[11px] font-semibold text-chrome-300">
                {formatNumber(data.totals.leads_active + data.totals.leads_success + data.totals.leads_closed)} всего
              </span>
            </div>
            <p className="mt-2 text-[12.5px] text-chrome-500">
              Успешные · {formatNumber(data.totals.leads_success)}
              <span className="px-1.5 text-chrome-800">·</span>
              {plural(data.totals.base_contacts, "номер", "номера", "номеров")} в базе
            </p>

            <div className="mt-4">
              <div className="flex items-baseline justify-between">
                <p className="text-[11.5px] font-medium text-chrome-500">Активность за 7 дней</p>
                <p className="text-[11.5px] font-semibold text-chrome-300">
                  {weeklyActions > 0 ? weeklyActions : "—"}
                </p>
              </div>

              <div className="mt-2.5 grid grid-cols-7 items-end gap-1.5">
                {data.weekly.map((point, index) => {
                  const value = point.actions ?? 0;
                  const ratio = actionPeak ? value / actionPeak : 0;
                  const isToday = index === data.weekly.length - 1;
                  return (
                    <div key={point.label} className="flex flex-col items-center gap-1.5">
                      <motion.div
                        title={point.label + " · " + value}
                        initial={{ scaleY: 0.1 }}
                        animate={{ scaleY: 0.1 + ratio * 0.9 }}
                        transition={{ duration: 0.32, delay: index * 0.018, ease: [0.2, 0.8, 0.2, 1] }}
                        style={{
                          backgroundColor: value
                            ? `rgba(255,255,255,${0.26 + Math.pow(ratio, 0.6) * 0.56})`
                            : "rgba(255,255,255,0.045)",
                        }}
                        className="h-14 w-full origin-bottom rounded-[5px]"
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

          <section>
            <SectionHeader title="Воронка" action={<Link className="text-xs" to="/lead-stats">Команда и планы ↗</Link>}/>
            <Link to="/leads" className="liquid-card funnel">
              {[
                ["В базе",data.totals.base_contacts],["Активные",data.totals.leads_active],
                ["Успешные",data.totals.leads_success],["Закрытые",data.totals.leads_closed],
              ].map(([label,count]) => (
                <div key={label}><span>{label}</span>
                  <i><motion.span initial={{scaleX:0}} animate={{scaleX:Number(count)/Math.max(1,
                    data.totals.base_contacts,data.totals.leads_active,data.totals.leads_success,data.totals.leads_closed)}}
                    transition={{duration:.38, ease:"easeOut"}}/></i><b><Counter value={Number(count)}/></b>
                </div>
              ))}
            </Link>
          </section>
          <div className="shortcuts">
            <Link to="/bases" className="liquid-card"><Metal name="stack"/>Базы</Link>
            <Link to="/lead-stats" className="liquid-card"><Metal name="bars"/>Планы</Link>
            <Link to="/activity" className="liquid-card"><Metal name="folder"/>Журнал</Link>
          </div>
          <section>
            <SectionHeader title="Лента команды" action={<Link className="text-xs" to="/activity">Все ↗</Link>}/>
            {data.recent_activity.length ? <ActivityFeed items={data.recent_activity.slice(0,3)} showUser/> :
              <p className="text-sm text-chrome-400">Пока нет действий</p>}
          </section>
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
                label: "Лиды",
                value: formatNumber(data.totals.leads_active),
                hint: "в работе",
                icon: Target,
                onClick: () => navigate("/leads"),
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
                to="/leads"
                className="flex items-center gap-3 px-4 py-3.5 transition active:bg-white/[0.04]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.07]">
                  <Target className="h-[17px] w-[17px] text-chrome-100" strokeWidth={1.9} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-white">Лиды</span>
                  <span className="block truncate text-[12px] text-chrome-500">Звонки и статусы</span>
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-chrome-600" />
              </Link>
              <div className="hairline ml-16" />
              <Link
                to="/bases"
                className="flex items-center gap-3 px-4 py-3.5 transition active:bg-white/[0.04]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.07]">
                  <Phone className="h-[17px] w-[17px] text-chrome-100" strokeWidth={1.9} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-white">Базы</span>
                  <span className="block truncate text-[12px] text-chrome-500">Номера на обзвон</span>
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-chrome-600" />
              </Link>
              <div className="hairline ml-16" />
              <Link
                to="/lead-stats"
                className="flex items-center gap-3 px-4 py-3.5 transition active:bg-white/[0.04]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.07]">
                  <BarChart3 className="h-[17px] w-[17px] text-chrome-100" strokeWidth={1.9} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-white">
                    Статистика лидов
                  </span>
                  <span className="block truncate text-[12px] text-chrome-500">Кто кому звонил</span>
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-chrome-600" />
              </Link>
              <div className="hairline ml-16" />
              <Link
                to="/referrals"
                className="flex items-center gap-3 px-4 py-3.5 transition active:bg-white/[0.04]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.07]">
                  <Link2 className="h-[17px] w-[17px] text-chrome-100" strokeWidth={1.9} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold text-white">Рефералы</span>
                  <span className="block truncate text-[12px] text-chrome-500">Кто кого привёл</span>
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
