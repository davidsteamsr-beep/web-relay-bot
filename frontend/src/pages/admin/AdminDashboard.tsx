import { motion } from "framer-motion";
import {
  ArrowUpRight,
  BarChart3,
  ChevronRight,
  Images,
  Link2,
  Phone,
  Target,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { ErrorState, MetricRail } from "../../components/ui";
import { formatNumber } from "../../lib/format";
import { api } from "../../lib/api";
import { useApi } from "../../lib/useApi";

/** Ступени «раскалённости» для столбиков недели: от угля до светлого металла. */
const BAR_TONES = ["#4a1008", "#7d1508", "#a31d0a", "#c92c10", "#ee5420", "#ff8a42", "#ffd8ab"];

function barTone(value: number, peak: number): string {
  if (!value || !peak) return BAR_TONES[0];
  const ratio = Math.pow(value / peak, 0.55);
  const step = Math.min(
    BAR_TONES.length - 1,
    Math.max(1, Math.round(ratio * (BAR_TONES.length - 1))),
  );
  return BAR_TONES[step];
}

function QuickAction({
  to,
  icon: Icon,
  title,
  hint,
}: {
  to: string;
  icon: LucideIcon;
  title: string;
  hint: string;
}) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 px-4 py-3 transition active:bg-[rgba(255,80,30,0.08)]"
    >
      <span className="thermal-tile">
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15.5px] font-semibold text-[#f4e3d1]">{title}</span>
        <span className="block truncate text-[12.5px] text-[#b98a75]">{hint}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-[#a8563a]" strokeWidth={2.2} />
    </Link>
  );
}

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
      <p className="mb-4 text-[15px] font-medium text-[#e6c8b4]">
        {today.charAt(0).toUpperCase() + today.slice(1)}
      </p>

      {loading && !data ? (
        <div className="space-y-4">
          <div className="thermal-card h-52 animate-pulse" />
          <div className="thermal-card h-[168px] animate-pulse" />
        </div>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : data ? (
        <div className="space-y-4">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="thermal-card overflow-hidden p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-[14px] font-semibold text-[#f2e2d0]">Лиды в работе</p>
              <span className="shrink-0 rounded-full border border-[#ff5a24]/45 px-3 py-1 text-[12px] font-semibold text-[#f0d7c2]">
                {formatNumber(
                  data.totals.leads_active + data.totals.leads_success + data.totals.leads_closed,
                )}{" "}
                всего
              </span>
            </div>

            <p className="thermal-stat mt-1.5 text-[46px] leading-[0.95]">
              {formatNumber(data.totals.leads_active)}
            </p>

            <p className="mt-1.5 text-[12.5px] text-[#c1947f]">
              {formatNumber(data.totals.leads_success)} успешных
              <span className="px-1.5 text-[#7a4436]">·</span>
              {formatNumber(data.totals.base_contacts)} номеров в базе
            </p>

            <div className="mt-4">
              <div className="flex items-baseline justify-between">
                <p className="text-[12.5px] font-medium text-[#e2c3ae]">Активность за 7 дней</p>
                <p className="text-[12.5px] font-semibold text-[#f7e7d6]">
                  {weeklyActions > 0 ? formatNumber(weeklyActions) : "—"}
                </p>
              </div>

              <div className="mt-2.5 grid grid-cols-7 gap-1.5">
                {data.weekly.map((point, index) => {
                  const value = point.actions ?? 0;
                  const tone = barTone(value, actionPeak);
                  const isToday = index === data.weekly.length - 1;
                  return (
                    <div key={point.label} className="flex flex-col items-center gap-1.5">
                      <div
                        style={{
                          backgroundColor: tone,
                          boxShadow:
                            value && value === actionPeak
                              ? "0 0 14px rgba(255,120,50,0.5)"
                              : undefined,
                        }}
                        className="h-7 w-full rounded-[4px]"
                      />
                      <span
                        className={`text-[9.5px] uppercase leading-none tracking-[0.06em] ${
                          isToday ? "text-[#f0d7c2]" : "text-[#8f6455]"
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
            variant="thermal"
            items={[
              {
                label: "Пользователи",
                value: formatNumber(data.totals.users),
                hint: `${data.totals.managers} чел. · ${data.totals.executors} исп.`,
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
            <div className="mb-2 flex items-center justify-between gap-3 px-1">
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.1em] text-[#f0dcc8]">
                Быстрые действия
              </h2>
              <Link
                to="/more"
                className="flex items-center gap-1 text-[13px] font-medium text-[#f0dcc8] transition active:opacity-60"
              >
                Ещё <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
              </Link>
            </div>

            <div className="thermal-card overflow-hidden p-0">
              <QuickAction to="/users" icon={Users} title="Пользователи" hint="Роли и доступ" />
              <div className="thermal-rule mx-4 opacity-45" />
              <QuickAction to="/leads" icon={Target} title="Лиды" hint="Звонки и статусы" />
              <div className="thermal-rule mx-4 opacity-45" />
              <QuickAction to="/bases" icon={Phone} title="Базы" hint="Номера на обзвон" />
              <div className="thermal-rule mx-4 opacity-45" />
              <QuickAction
                to="/lead-stats"
                icon={BarChart3}
                title="Статистика лидов"
                hint="Кто кому звонил"
              />
              <div className="thermal-rule mx-4 opacity-45" />
              <QuickAction to="/referrals" icon={Link2} title="Рефералы" hint="Кто кого привёл" />
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
