import { Metal, Counter, Gauge } from "../../components/Studio";
import { ActivityFeed } from "../../components/ActivityFeed";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Avatar,
  CopyField,
  ErrorState,
  SectionHeader,
  Sheet,
} from "../../components/ui";
import { api } from "../../lib/api";
import { cn } from "../../lib/cn";
import { displayName, plural, pluralize } from "../../lib/format";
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

function WeekRow({ day }: { day: PlanDay }) {
  const dayNumber = Number(day.date.slice(8, 10));
  const rows = [
    { label: "Звонки", fact: day.calls_fact, plan: day.calls_plan, color: "#e1e1e1" },
    { label: "Демо", fact: day.demos_fact, plan: day.demos_plan, color: "#e1e1e1" },
    { label: "Успех", fact: day.successes_fact, plan: day.successes_plan, color: "#e1e1e1" },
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
            ? "bg-[#e1e1e1] text-black"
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

  const actions = useApi(() => api.myActivity(1, 3));
  const day = data?.plan_today;
  return (
    <div>
      {loading ? <div className="liquid-card h-52 animate-pulse" /> :
        error ? <ErrorState message={error} onRetry={refresh} /> : data && day ? (
        <div className="desk">
          <button type="button" className="liquid-card daily" onClick={() => { haptic("light"); setWeekOpen(true); }}>
            <div className="desk-title"><b>План на день</b><span>Неделя <ChevronRight size={14}/></span></div>
            <div className="gauges">
              <Gauge label="Звонки" value={day.calls_fact} max={day.calls_plan}/>
              <Gauge label="Демо" value={day.demos_fact} max={day.demos_plan}/>
              <Gauge label="Сделки" value={day.successes_fact} max={day.successes_plan}/>
            </div>
            <div className="plan-foot">
              <span>{data.plan.is_custom ? "Личный план" : "План команды"}</span>
              <span>Осталось {plural(Math.max(0,day.calls_plan-day.calls_fact),"звонок","звонка","звонков")}</span>
            </div>
          </button>
          <Link className="liquid-card dial-link" to="/base" state={{ focus: true }} onClick={() => haptic("medium")}>
            <Metal name="phone" size={46}/>
            <strong>Начать обзвон</strong>
            <span>{data.base_count} в базе</span><ArrowUpRight size={18}/>
          </Link>
          <div className="duet">
            <Link to="/leads" className="liquid-card tile">
              <span>Мои лиды <Metal name="target" size={40}/></span>
              <b><Counter value={data.leads_active}/> <small>{pluralize(data.leads_active,["активный","активных","активных"])}</small></b>
              <small>Сделки {data.leads_success} · Закрыто {data.leads_closed}</small>
            </Link>
            <button type="button" className="liquid-card tile" onClick={() => { haptic("light"); setRatingOpen(true); }}>
              <span>Рейтинг <Metal name="cup" size={44}/></span>
              <b>#{data.rating.rank || "—"} <small>из {data.rating.total}</small></b>
              <small>{formatPoints(data.points)} {pluralize(data.points,["очко","очка","очков"])} за неделю</small>
            </button>
          </div>
          <section>
            <SectionHeader title="Последние действия" action={<Link className="text-xs" to="/profile">Все ↗</Link>}/>
            {actions.error ? <ErrorState message={actions.error} onRetry={actions.refresh}/> :
              actions.data?.items.length ? <ActivityFeed items={actions.data.items} showUser={false}/> :
              <p className="text-sm text-chrome-400">{actions.loading ? "Загрузка…" : "Пока нет действий"}</p>}
          </section>
          <Link to="/referral" className="liquid-card desk-title p-4"><b>Приглашено · {data.invited_total}</b><span>{plural(data.referral_clicks,"переход","перехода","переходов")} ↗</span></Link>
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
                <span className="h-1.5 w-1.5 rounded-full bg-[#e1e1e1]" /> звонки
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#e1e1e1]" /> демо
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#e1e1e1]" /> успех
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
              Вы #{data.rating.rank || "—"} из {data.rating.total} · {formatPoints(data.points)} {pluralize(data.points,["очко","очка","очков"])}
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
