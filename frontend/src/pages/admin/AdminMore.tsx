import {
  Activity,
  ChevronRight,
  CircleDollarSign,
  Images,
  Settings2,
  UserRound,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, PageHeader } from "../../components/ui";
import { formatNumber, formatPercent } from "../../lib/format";
import { api } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import { useAuth } from "../../store/AuthContext";

export function AdminMore() {
  const { user, roleTitle } = useAuth();
  const { data } = useApi(() => api.adminDashboard(), []);

  const links = [
    { to: "/profile", label: "Мой профиль", hint: roleTitle, icon: UserRound },
    { to: "/users", label: "Пользователи", icon: Users },
    { to: "/publications", label: "Работы", icon: Images },
    { to: "/referrals", label: "Рефералы", icon: CircleDollarSign },
    { to: "/activity", label: "Журнал", icon: Activity },
    { to: "/settings", label: "Настройки", icon: Settings2 },
  ];

  return (
    <div>
      <PageHeader title="Ещё" subtitle="Управление системой" />

      <div className="mb-5 flex items-center justify-between rounded-[18px] bg-[#1c1c1e] px-4 py-3.5">
        <div>
          <p className="text-[13px] text-chrome-500">Пользователей</p>
          <p className="stat-value mt-0.5 text-[26px] leading-none">
            {formatNumber(data?.totals.users ?? 0)}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <Badge tone="silver">Ставка {formatPercent(data?.totals.referral_percent ?? 10)}</Badge>
          <Badge tone={data?.totals.channel_configured ? "success" : "warn"} dot>
            {data?.totals.channel_configured ? "Канал подключён" : "Канал не настроен"}
          </Badge>
        </div>
      </div>

      <div className="overflow-hidden rounded-[18px] bg-[#1c1c1e]">
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <Link
              key={link.to}
              to={link.to}
              className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-3 transition last:border-b-0 active:bg-white/[0.04]"
            >
              <Icon className="h-[18px] w-[18px] shrink-0 text-chrome-500" strokeWidth={1.8} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] text-white">{link.label}</p>
                {link.hint ? (
                  <p className="truncate text-[12px] text-chrome-500">{link.hint}</p>
                ) : null}
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-chrome-600" />
            </Link>
          );
        })}
      </div>

      <p className="mt-6 text-center text-[11px] uppercase tracking-[0.18em] text-chrome-700">
        Web Relay · {user ? roleTitle : "—"}
      </p>
    </div>
  );
}
