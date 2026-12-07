import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Images,
  Link2,
  MousePointerClick,
  Send,
  Sparkles,
  Users,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { PublicationCard } from "../../components/PublicationCard";
import { SilverChart } from "../../components/SilverChart";
import {
  Badge,
  Button,
  Card,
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
        eyebrow="Кабинет исполнителя"
        title={`${greeting()}, ${user?.first_name || "друг"}`}
        subtitle="Отправляйте работы в канал и следите за активностью"
      />

      {loading && !data ? (
        <div className="space-y-3">
          <div className="liquid-card h-28 animate-pulse" />
          <ListSkeleton rows={2} tall />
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
            <div className="pointer-events-none absolute -right-12 -top-14 h-36 w-36 rounded-full bg-white/[0.07] blur-2xl" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="label-caps">Ваши публикации</p>
                <p className="chrome-text mt-2 text-[40px] font-semibold leading-none tracking-[-0.04em]">
                  {formatNumber(data.publications)}
                </p>
                <p className="mt-2 text-[11px] text-chrome-500">
                  {plural(data.publications, "работа", "работы", "работ")} отправлено в канал
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.04]">
                <Images className="h-4 w-4 text-chrome-300" />
              </span>
            </div>
            <div className="mt-4">
              <SilverChart
                data={data.weekly}
                primaryKey="publications"
                primaryLabel="Работы"
                height={104}
                type="bar"
              />
            </div>
            <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-chrome-600">
              Публикации за 7 дней
            </p>
            <Button
              full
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
              hint="по реферальной ссылке"
              icon={MousePointerClick}
              delay={0.1}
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
              title="Последние работы"
              action={
                <Link
                  to="/publications"
                  className="flex items-center gap-1 text-[11px] font-medium text-chrome-400 transition hover:text-white"
                >
                  Все <ArrowUpRight className="h-3 w-3" />
                </Link>
              }
            />
            {data.recent_publications.length ? (
              <div className="space-y-2.5">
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
                description="Отправьте первую работу — она появится в приватном канале агентства."
                action={
                  <Button size="sm" icon={<Send className="h-4 w-4" />} onClick={() => navigate("/submit")}>
                    Отправить
                  </Button>
                }
              />
            )}
          </section>

          <Card className="flex items-center gap-3 p-4">
            <Link2 className="h-4 w-4 shrink-0 text-chrome-500" />
            <p className="text-[10.5px] leading-relaxed text-chrome-500">
              Каждая отправленная работа публикуется в приватном канале от вашего имени и
              сохраняется в истории.
            </p>
            <Badge tone="silver" className="shrink-0">
              live
            </Badge>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
