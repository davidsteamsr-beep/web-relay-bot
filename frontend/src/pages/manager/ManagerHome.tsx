import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  Handshake,
  Inbox,
  Phone,
  Target,
  Trophy,
  Users,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Avatar,
  CopyField,
  ErrorState,
  MetricRail,
  SectionHeader,
  Sheet,
} from "../../components/ui";
import { api } from "../../lib/api";
import { cn } from "../../lib/cn";
import { displayName, formatNumber, plural } from "../../lib/format";
import { haptic } from "../../lib/telegram";
import type { PlanDay, RatingEntry } from "../../lib/types";
import { useApi } from "../../lib/useApi";
import { useAuth } from "../../store/AuthContext";

function formatPoints(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function goalProgress(fact: number, plan: number): number {
  if (plan <= 0) return 1;
  return Math.min(1, fact / plan);
}

function PlanLine({
  label,
  fact,
  plan,
  accent,
}: {
  label: string;
  fact: number;
  plan: number;
  accent: string;
}) {
  const ratio = goalProgress(fact, plan);
  const done = fact >= plan;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[12.5px] font-medium text-white/80">{label}</span>
        <span className={cn("text-[13px] font-semibold tabular-nums", done ? "text-[#b8ffcc]" : "text-white")}>
          {formatNumber(fact)}
          <span className="text-[11.5px] font-normal text-white/45"> / {formatNumber(plan)}</span>
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/15">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${Math.round(ratio * 100)}%` }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="h-full rounded-full"
          style={{ backgroundColor: accent }}
        />
      </div>
    </div>
  );
}

function WeekRow({ day }: { day: PlanDay }) {
  const dayNumber = Number(day.date.slice(8, 10));
  const rows = [
    { label: "Звонки", fact: day.calls_fact, plan: day.calls_plan, color: "#64d2ff" },
    { label: "Демо", fact: day.demos_fact, plan: day.demos_plan, color: "#30d158" },
    { label: "Успех", fact: day.successes_fact, plan: day.successes_plan, color: "#ffd60a" },
  ];
  return (
    <div
      className={cn(
        "rounded-xl px-2.5 py-2.5",
        day.is_today ? "bg-white/[0.07]" : "bg-transparent",
      )}
    >
      <div className="flex items-center gap-3">
        <div className="w-9 shrink-0 text-center">
          <p className={cn("text-[13px] font-semibold", day.is_today ? "text-white" : "text-chrome-300")}>
            {day.label}
          </p>
          <p className="mt-0.5 text-[10.5px] text-chrome-500">{dayNumber}</p>
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          {rows.map((row) => (
            <div key={row.label} className="flex items-center gap-2">
              <span className="w-[46px] shrink-0 text-[10.5px] text-chrome-500">{row.label}</span>
              <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/[0.1]">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.round(goalProgress(row.fact, row.plan) * 100)}%`,
                    backgroundColor: row.color,
                  }}
                />
              </div>
              <span className="w-9 shrink-0 text-right text-[10.5px] tabular-nums text-chrome-400">
                {row.fact}/{row.plan}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function RatingRow({ entry, index, meId }: { entry: RatingEntry; index: number; meId?: number }) {
  const mine = entry.manager.id === meId;
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl px-2.5 py-2",
        mine ? "bg-white/[0.08]" : "bg-transparent",
      )}
    >
      <span
        className={cn(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10.5px] font-semibold tabular-nums",
          index === 0
            ? "bg-[#ffd60a] text-black"
            : index < 3
              ? "bg-white/[0.14] text-white"
              : "bg-white/[0.05] text-chrome-500",
        )}
      >
        {index + 1}
      </span>
      <Avatar user={entry.manager} size="xs" />
      <p className={cn("min-w-0 flex-1 truncate text-[13px] font-medium", mine ? "text-white" : "text-chrome-200")}>
        {displayName(entry.manager)}
        {mine ? <span className="ml-1.5 text-[10.5px] text-chrome-500">вы</span> : null}
      </p>
      <p className="shrink-0 text-[12.5px] font-semibold tabular-nums text-white">
        {formatPoints(entry.points)}
      </p>
    </div>
  );
}

export function ManagerHome() {
  const { user } = useAuth();
  const { data, loading, error, refresh } = useApi(() => api.managerDashboard(), []);
  const [weekOpen, setWeekOpen] = useState(false);
  const [ratingOpen, setRatingOpen] = useState(false);

  const today = new Date().toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
  });

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-chrome-500">
          Сегодня, {today}
        </p>
        {data ? (
          <span className="whitespace-nowrap rounded-full border border-white/[0.12] bg-white/[0.05] px-3 py-1 text-[11.5px] font-semibold text-chrome-200">
            {formatPoints(data.points)} очков
          </span>
        ) : null}
      </div>

      {loading && !data ? (
        <div className="space-y-3">
          <div className="h-[280px] animate-pulse rounded-[24px] bg-white/[0.04]" />
          <div className="liquid-card h-40 animate-pulse" />
        </div>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : data ? (
        <div className="space-y-5">
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => {
              haptic("light");
              setWeekOpen(true);
            }}
            className="relative block w-full overflow-hidden rounded-[24px] border border-white/[0.12] bg-gradient-to-br from-[#205586] via-[#173e64] to-[#0c1a2b] p-5 text-left shadow-[0_30px_70px_-40px_rgba(0,0,0,0.9)] transition active:scale-[0.995]"
          >
            <div className="pointer-events-none absolute -right-16 -top-24 h-52 w-52 rounded-full bg-[#64d2ff]/20 blur-[60px]" />
            <div className="pointer-events-none absolute -bottom-24 -left-16 h-44 w-44 rounded-full bg-[#30d158]/10 blur-[60px]" />

            <div className="relative flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium text-white/65">План на день</p>
                <p className="mt-1 text-[17px] font-semibold tracking-[-0.02em] text-white">
                  {plural(data.plan.calls, "звонок", "звонка", "звонков")} ·{" "}
                  {data.plan.demos} демо
                </p>
                <p className="mt-1 text-[12px] text-white/50">
                  {data.plan.is_custom ? "План от администратора" : "Авто-план команды"}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-[44px] font-semibold leading-none tracking-[-0.05em] text-white">
                  {(() => {
                    const goals = [data.plan_today.calls_plan, data.plan_today.demos_plan, data.plan_today.successes_plan].filter(
                      (plan) => plan > 0,
                    ).length;
                    const done = [
                      [data.plan_today.calls_fact, data.plan_today.calls_plan],
                      [data.plan_today.demos_fact, data.plan_today.demos_plan],
                      [data.plan_today.successes_fact, data.plan_today.successes_plan],
                    ].filter(([fact, plan]) => plan > 0 && fact >= plan).length;
                    return goals > 0 ? Math.round((done / goals) * 100) : 100;
                  })()}
                  <span className="text-[22px] text-white/70">%</span>
                </p>
                <p className="mt-1 text-[11px] text-white/55">
                  {[data.plan_today.calls_plan, data.plan_today.demos_plan, data.plan_today.successes_plan].filter(
                    (plan) => plan > 0,
                  ).length > 0
                    ? `${[
                        [data.plan_today.calls_fact, data.plan_today.calls_plan],
                        [data.plan_today.demos_fact, data.plan_today.demos_plan],
                        [data.plan_today.successes_fact, data.plan_today.successes_plan],
                      ].filter(([fact, plan]) => plan > 0 && fact >= plan).length} из ${
                        [data.plan_today.calls_plan, data.plan_today.demos_plan, data.plan_today.successes_plan].filter(
                          (plan) => plan > 0,
                        ).length
                      } целей`
                    : "цели не заданы"}
                </p>
              </div>
            </div>

            <div className="relative mt-5 space-y-3">
              <PlanLine
                label="Звонки"
                fact={data.plan_today.calls_fact}
                plan={data.plan_today.calls_plan}
                accent="#8fe3ff"
              />
              <PlanLine
                label="Демо"
                fact={data.plan_today.demos_fact}
                plan={data.plan_today.demos_plan}
                accent="#7ef0a2"
              />
              <PlanLine
                label="Успешные"
                fact={data.plan_today.successes_fact}
                plan={data.plan_today.successes_plan}
                accent="#ffe066"
              />
            </div>

            <div className="relative mt-4 flex items-center justify-between text-[12px] text-white/55">
              <span>
                Осталось:{" "}
                {plural(
                  Math.max(0, data.plan_today.calls_plan - data.plan_today.calls_fact),
                  "звонок",
                  "звонка",
                  "звонков",
                )}
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-white/80">
                Неделя <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </motion.button>

          <button
            type="button"
            onClick={() => {
              haptic("light");
              setRatingOpen(true);
            }}
            className="liquid-card block w-full p-4 text-left transition active:scale-[0.995]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium text-chrome-500">Рейтинг недели</p>
                <p className="mt-1.5 text-[24px] font-semibold leading-none tracking-[-0.03em] text-white">
                  Вы #{data.rating.rank || "—"}
                  <span className="text-[14px] font-medium text-chrome-500"> из {data.rating.total}</span>
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.05]">
                <Trophy className="h-[18px] w-[18px] text-[#ffd60a]" strokeWidth={1.8} />
              </span>
            </div>

            <div className="mt-3 space-y-1">
              {data.rating.leaders.slice(0, 3).map((entry, index) => (
                <RatingRow key={entry.manager.id} entry={entry} index={index} meId={user?.id} />
              ))}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-3 text-[12px]">
              <span className="text-chrome-500">
                {formatPoints(data.points)} очков за неделю
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-chrome-300">
                Все <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </button>

          <MetricRail
            items={[
              {
                label: "Активные лиды",
                value: formatNumber(data.leads_active),
                hint: "в работе",
                icon: Inbox,
              },
              {
                label: "Успешные",
                value: formatNumber(data.leads_success),
                hint: "закрытые сделки",
                icon: Handshake,
              },
              {
                label: "Закрытые",
                value: formatNumber(data.leads_closed),
                hint: "без результата",
                icon: XCircle,
              },
              {
                label: "Приглашено",
                value: formatNumber(data.invited_total),
                hint: `переходов: ${formatNumber(data.referral_clicks)}`,
                icon: Users,
              },
            ]}
          />

          <Link
            to="/base"
            className="liquid-card flex items-center gap-3.5 p-4 transition duration-300 hover:border-white/[0.16] active:scale-[0.99]"
          >
            <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04]">
              <span className="absolute -inset-[5px] rounded-full border border-dashed border-white/[0.07]" />
              <Phone className="h-[19px] w-[19px] text-chrome-200" strokeWidth={1.8} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold tracking-[-0.015em] text-white">
                База на обзвон
              </span>
              <span className="mt-0.5 block truncate text-[12.5px] text-chrome-500">
                {data.base_count > 0
                  ? `${plural(data.base_count, "номер", "номера", "номеров")} ждут звонка`
                  : "номера выдаёт администратор"}
              </span>
            </span>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-chrome-500" />
          </Link>

          <Link
            to="/leads"
            className="liquid-card flex items-center gap-3.5 p-4 transition duration-300 hover:border-white/[0.16] active:scale-[0.99]"
          >
            <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04]">
              <span className="absolute -inset-[5px] rounded-full border border-dashed border-white/[0.07]" />
              <Target className="h-[19px] w-[19px] text-chrome-200" strokeWidth={1.8} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold tracking-[-0.015em] text-white">
                Мои лиды
              </span>
              <span className="mt-0.5 block truncate text-[12.5px] text-chrome-500">
                Звонки с проверенным статусом
              </span>
            </span>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-chrome-500" />
          </Link>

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
        </div>
      ) : null}

      <Sheet
        open={weekOpen}
        onClose={() => setWeekOpen(false)}
        title="План на неделю"
        description="Пн–Вс · факт / план"
      >
        {data ? (
          <div className="space-y-1">
            <div className="mb-1 flex items-center gap-4 px-2 text-[10.5px] text-chrome-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#64d2ff]" /> звонки
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#30d158]" /> демо
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#ffd60a]" /> успех
              </span>
            </div>
            {data.plan_week.map((day) => (
              <WeekRow key={day.date} day={day} />
            ))}
            <p className="flex items-start gap-1.5 px-2 pt-3 text-[11.5px] leading-snug text-chrome-600">
              <CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              План на каждый день одинаковый. Администратор может переопределить его в статистике лидов.
            </p>
          </div>
        ) : null}
      </Sheet>

      <Sheet
        open={ratingOpen}
        onClose={() => setRatingOpen(false)}
        title="Рейтинг менеджеров"
        description="Неделя · успех 3, демо 2, активный 1, звонок 0.5"
        footer={
          data ? (
            <p className="text-center text-[12px] text-chrome-500">
              Вы #{data.rating.rank || "—"} из {data.rating.total} · {formatPoints(data.points)} очков
            </p>
          ) : undefined
        }
      >
        {data ? (
          <AnimatePresence initial={false}>
            <div className="space-y-1">
              {data.rating.leaders.map((entry, index) => (
                <RatingRow key={entry.manager.id} entry={entry} index={index} meId={user?.id} />
              ))}
            </div>
          </AnimatePresence>
        ) : null}
      </Sheet>
    </div>
  );
}
