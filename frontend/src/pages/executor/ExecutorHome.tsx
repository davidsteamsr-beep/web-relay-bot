import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Images,
  MousePointerClick,
  Send,
  Sparkles,
  Users,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { PublicationCard } from "../../components/PublicationCard";
import { SilverChart } from "../../components/SilverChart";
import {
  Button,
  CopyField,
  EmptyState,
  ErrorState,
  ListSkeleton,
  PageHeader,
  SectionHeader,
  StatCard,
} from "../../components/ui";
import { api } from "../../lib/api";
import { formatNumber, greeting, plural } from "../../lib/format";
import { useApi } from "../../lib/useApi";
import { useAuth } from "../../store/AuthContext";

export function ExecutorHome() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error, refresh } = useApi(() => api.executorDashboard(), []);

  return (
    <div>
      <PageHeader
        title={`${greeting()}, ${user?.first_name || "друг"}`}
        subtitle="Работы и рефералка"
      />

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
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="liquid-card p-5"
          >
            <p className="text-[13px] text-chrome-500">Работы в канале</p>
            <p className="stat-value mt-1 text-[44px] leading-none">
              {formatNumber(data.publications)}
            </p>
            <p className="mt-1.5 text-[13px] text-chrome-500">
              {plural(data.publications, "работа", "работы", "работ")}
            </p>

            <div className="mt-4">
              <SilverChart
                data={data.weekly}
                primaryKey="publications"
                primaryLabel="Работы"
                height={104}
                type="bar"
              />
            </div>
            <p className="mt-1 text-[12px] text-chrome-600">За 7 дней</p>

            <Button
              full
              size="lg"
              className="mt-4"
              onClick={() => navigate("/submit")}
              icon={<Send className="h-4 w-4" />}
            >
              Отправить работу
            </Button>
          </motion.div>

          <div className="grid grid-cols-2 gap-2.5">
            <StatCard
              label="Приглашено"
              value={formatNumber(data.invited)}
              hint="по вашей ссылке"
              icon={Users}
              delay={0.05}
            />
            <StatCard
              label="Переходы"
              value={formatNumber(data.referral_clicks)}
              hint="по ссылке"
              icon={MousePointerClick}
              delay={0.1}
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

          <div className="flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-chrome-700">
            <Images className="h-3 w-3" />
            работы публикуются в канал
          </div>
        </div>
      ) : null}
    </div>
  );
}
