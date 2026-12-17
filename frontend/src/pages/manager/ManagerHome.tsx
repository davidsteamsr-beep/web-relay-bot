import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Handshake,
  Inbox,
  Phone,
  Target,
  Users,
  XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  CopyField,
  ErrorState,
  MetricRail,
  PageHeader,
  SectionHeader,
} from "../../components/ui";
import { api } from "../../lib/api";
import { formatNumber } from "../../lib/format";
import { useApi } from "../../lib/useApi";

export function ManagerHome() {
  const { data, loading, error, refresh } = useApi(() => api.managerDashboard(), []);

  return (
    <div>
      <PageHeader subtitle="База, звонки и лиды" />

      {loading && !data ? (
        <div className="space-y-3">
          <div className="liquid-card h-40 animate-pulse" />
          <div className="liquid-card h-40 animate-pulse" />
        </div>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : data ? (
        <div className="space-y-5">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <Link
              to="/base"
              className="liquid-card relative block overflow-hidden p-5 transition active:scale-[0.995]"
            >
              <div className="pointer-events-none absolute -right-14 -top-20 h-44 w-44 rounded-full bg-white/[0.07] blur-[60px]" />
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-medium text-chrome-500">На обзвон</p>
                  <p className="stat-value mt-1.5 text-[44px] leading-none">
                    {formatNumber(data.base_count)}
                  </p>
                  <p className="mt-2 text-[12.5px] text-chrome-500">
                    {data.base_count > 0
                      ? "номера ждут звонка — откройте базу"
                      : "номера выдаёт администратор командой /send"}
                  </p>
                </div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.05]">
                  <Phone className="h-[19px] w-[19px] text-chrome-200" strokeWidth={1.8} />
                </span>
              </div>
              <div className="mt-4 flex items-center gap-1 text-[13px] font-medium text-chrome-300">
                Открыть базу <ArrowUpRight className="h-3.5 w-3.5" />
              </div>
            </Link>
          </motion.div>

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
    </div>
  );
}
