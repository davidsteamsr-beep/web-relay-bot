import {
  Activity,
  ChevronRight,
  CircleDollarSign,
  Images,
  Settings2,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, Brand, PageHeader, SectionHeader } from "../../components/ui";
import { formatNumber, formatPercent, roleLabel } from "../../lib/format";
import { api } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import { useAuth } from "../../store/AuthContext";

export function AdminMore() {
  const { user, roleTitle } = useAuth();
  const { data } = useApi(() => api.adminDashboard(), []);

  const links = [
    { to: "/profile", label: "Мой профиль", hint: roleTitle, icon: UserRound },
    { to: "/users", label: "Пользователи", hint: "Роли, блокировки, связи", icon: Users },
    { to: "/publications", label: "Работы", hint: "Публикации в канал", icon: Images },
    { to: "/referrals", label: "Рефералы", hint: "Начисления и выплаты", icon: CircleDollarSign },
    { to: "/activity", label: "Журнал действий", hint: "Полная история событий", icon: Activity },
    { to: "/settings", label: "Настройки", hint: "Процент, канал, бот", icon: Settings2 },
  ];

  return (
    <div>
      <PageHeader eyebrow="Администрирование" title="Ещё" subtitle="Управление системой и сервисами" />

      <div className="liquid-card mb-5 flex items-center gap-4 p-5">
        <Brand />
        <div className="ml-auto text-right">
          <p className="text-[10px] uppercase tracking-[0.16em] text-chrome-600">Пользователей</p>
          <p className="mt-1 text-[18px] font-semibold text-white">
            {formatNumber(data?.totals.users ?? 0)}
          </p>
        </div>
      </div>

      <SectionHeader title="Разделы" />
      <div className="liquid-card divide-y divide-white/[0.05] p-1.5">
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <Link
              key={link.to}
              to={link.to}
              className="flex items-center gap-3 rounded-2xl px-3 py-3 transition hover:bg-white/[0.04] active:bg-white/[0.05]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.07] bg-gradient-to-b from-white/[0.07] to-transparent">
                <Icon className="h-4 w-4 text-chrome-300" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-chrome-100">{link.label}</p>
                <p className="truncate text-[10.5px] text-chrome-600">{link.hint}</p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-chrome-700" />
            </Link>
          );
        })}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <div className="liquid-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-[9.5px] uppercase tracking-[0.16em] text-chrome-600">Ставка</p>
            <ShieldCheck className="h-3.5 w-3.5 text-chrome-600" />
          </div>
          <p className="stat-value mt-2 text-[20px]">{formatPercent(data?.totals.referral_percent ?? 10)}</p>
          <p className="mt-1 text-[10px] text-chrome-600">максимум 10%</p>
        </div>
        <div className="liquid-card p-4">
          <div className="flex items-center justify-between">
            <p className="text-[9.5px] uppercase tracking-[0.16em] text-chrome-600">Канал</p>
            <Images className="h-3.5 w-3.5 text-chrome-600" />
          </div>
          <p className="mt-2">
            <Badge tone={data?.totals.channel_configured ? "success" : "warn"} dot>
              {data?.totals.channel_configured ? "Подключён" : "Не настроен"}
            </Badge>
          </p>
          <p className="mt-2 text-[10px] text-chrome-600">
            {formatNumber(data?.totals.publications ?? 0)} публикаций
          </p>
        </div>
      </div>

      <div className="mt-6 rounded-3xl border border-white/[0.05] bg-white/[0.012] p-4">
        <p className="text-[10.5px] leading-relaxed text-chrome-600">
          WEB RELAY CRM · роли: {user ? roleLabel(user.role) : "—"} · доступ администраторов
          ограничен двумя учётными записями из конфигурации.
        </p>
      </div>
    </div>
  );
}
