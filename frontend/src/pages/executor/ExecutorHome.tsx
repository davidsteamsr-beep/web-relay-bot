import { Metal, Counter } from "../../components/Studio";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Images,
  MousePointerClick,
  Send,
  Sparkles,
  Users,
} from "lucide-react";
import { Suspense, lazy } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PublicationCard } from "../../components/PublicationCard";
import {
  Button,
  CopyField,
  EmptyState,
  ErrorState,
  ListSkeleton,
  MetricRail,
  PageHeader,
  SectionHeader,
} from "../../components/ui";
import { api } from "../../lib/api";
import { formatNumber, plural } from "../../lib/format";
import { useApi } from "../../lib/useApi";

// recharts весит 111 КБ в сжатом виде и нужен только исполнителю на главной.
// Грузим отдельным куском, чтобы админ и менеджер не платили за него.
const SilverChart = lazy(() =>
  import("../../components/SilverChart").then((module) => ({ default: module.SilverChart })),
);

export function ExecutorHome() {
  const navigate = useNavigate();
  const { data, loading, error, refresh } = useApi(() => api.executorDashboard(), []);

  const weeklyWorks = data?.weekly.reduce((sum, point) => sum + (point.publications ?? 0), 0) ?? 0;

  return (
    <div>
      <PageHeader subtitle="Работы и рефералка" />

      {loading && !data ? (
        <div className="space-y-3">
          <div className="liquid-card h-52 animate-pulse" />
          <ListSkeleton rows={2} />
        </div>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : data ? (
        <div className="space-y-5">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.23, ease: [0.22, 1, 0.36, 1] }}
            className="studio-hero liquid-card p-5"
          >
            <div className="folder-display"><Metal name="folder" size={87}/></div>
            <p className="text-[12.5px] font-medium text-chrome-500">Работы в канале</p>
            <p className="stat-value mt-1.5 text-[40px] leading-none">
              <Counter value={data.publications}/>
            </p>
            <p className="mt-2 text-[12.5px] text-chrome-500">
              {plural(data.publications, "работа", "работы", "работ")}
              <span className="px-1.5 text-chrome-800">·</span>
              {plural(weeklyWorks, "новая", "новые", "новых")} за 7 дней
            </p>

            {weeklyWorks > 0 ? (
              <div className="mt-3">
                <Suspense fallback={<div className="h-[104px]" />}>
                  <SilverChart
                    data={data.weekly}
                    primaryKey="publications"
                    primaryLabel="Работы"
                    height={104}
                    type="bar"
                  />
                </Suspense>
              </div>
            ) : (
              <div className="mt-4 flex items-center gap-2 text-[12.5px] text-chrome-600">
                <span className="h-1 w-1 rounded-full bg-white/40" />
                за неделю ничего не выходило
              </div>
            )}

            <Button
              full
              size="lg"
              className="mt-4"
              onClick={() => navigate("/submit")}
              icon={<Metal name="send" size={28}/>}
            >
              Отправить работу
            </Button>
          </motion.div>

          <section>
            <SectionHeader
              title="Последние работы"
              action={
                <Link
                  to="/publications"
                  className="flex items-center gap-1 text-[13px] font-medium text-chrome-400 transition active:text-white"
                >
                  Все <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            {data.recent_publications.length ? (
              <div className="space-y-2">
                {data.recent_publications.slice(0, 3).map((publication) => (
                  <PublicationCard
                    key={publication.id}
                    publication={publication}
                    showAuthor={false}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Sparkles}
                title="Пока нет работ"
                description="Отправьте первую — она уйдёт в канал."
                action={
                  <Button size="sm" icon={<Send className="h-4 w-4" />} onClick={() => navigate("/submit")}>
                    Отправить
                  </Button>
                }
              />
            )}
          </section>

          <MetricRail
            items={[
              {
                label: "Приглашено",
                value: formatNumber(data.invited),
                hint: "по вашей ссылке",
                icon: Users,
                onClick: () => navigate("/referral"),
              },
              {
                label: "Переходы",
                value: formatNumber(data.referral_clicks),
                hint: "по ссылке",
                icon: MousePointerClick,
              },
            ]}
          />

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

          <div className="flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-chrome-700">
            <Images className="h-3 w-3" />
            работы публикуются в канал
          </div>
        </div>
      ) : null}
    </div>
  );
}
