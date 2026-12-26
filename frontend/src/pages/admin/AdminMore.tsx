import { Metal } from "../../components/Studio";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "../../components/ui";
import { formatNumber, pluralize } from "../../lib/format";
import { api } from "../../lib/api";
import { useApi } from "../../lib/useApi";
import { useAuth } from "../../store/AuthContext";

export function AdminMore() {
  const { user, roleTitle } = useAuth();
  const { data } = useApi(() => api.adminDashboard(), []);

  const models: Record<string,string> = {"/profile":"person","/users":"people","/publications":"folder","/leads":"target","/bases":"stack","/lead-stats":"bars","/referrals":"link","/activity":"grid"};
  const links = [
    { to: "/profile", label: "Мой профиль", hint: roleTitle },
    { to: "/users", label: "Пользователи", hint: "Роли и доступ" },
    { to: "/publications", label: "Работы", hint: "Лента канала" },
    { to: "/leads", label: "Лиды", hint: "Звонки и статусы" },
    { to: "/bases", label: "Базы", hint: "Номера на обзвон" },
    { to: "/lead-stats", label: "Статистика лидов", hint: "Кто кому звонил" },
    { to: "/referrals", label: "Рефералы", hint: "Кто кого привёл" },
    { to: "/activity", label: "Журнал", hint: "События системы" },
    { to: "/settings", label: "Настройки", hint: "Ставка и окружение" },
  ];

  const users = data?.totals.users ?? 0;
  const channelOn = Boolean(data?.totals.channel_configured);

  return (
    <div>
      <PageHeader title="Ещё" subtitle="Управление системой" />

      <div className="liquid-card relative overflow-hidden p-4">
        <div className="pointer-events-none absolute -right-12 -top-16 h-36 w-36 rounded-full bg-white/[0.06] blur-[56px]" />
        <p className="scene-kicker">В системе</p>
        <p className="mt-2 flex items-baseline gap-1.5">
          <span className="stat-value text-[30px] leading-none">{formatNumber(users)}</span>
          <span className="text-[12.5px] text-chrome-500">
            {pluralize(users, ["пользователь", "пользователя", "пользователей"])}
          </span>
        </p>

        <div className="hairline-dotted my-3.5" />

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-chrome-400">
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-white/60" />
            в базе {formatNumber(data?.totals.base_contacts ?? 0)}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-white/60" />
            в работе {formatNumber(data?.totals.leads_active ?? 0)}
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className={`h-1.5 w-1.5 rounded-full ${channelOn ? "bg-success" : "bg-warn"}`}
            />
            {channelOn ? "канал подключён" : "канал не настроен"}
          </span>
        </div>
      </div>

      <div className="more-links mt-4">
        {links.map((link) => {
          return (
            <Link
              key={link.to}
              to={link.to}
              className="liquid-card"
            >
              <span>
                <Metal name={models[link.to] || "gauge"} size={34}/>
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14.5px] font-medium text-white">{link.label}</p>
                {link.hint ? (
                  <p className="truncate text-[11.5px] text-chrome-600">{link.hint}</p>
                ) : null}
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-chrome-700" />
            </Link>
          );
        })}
      </div>

      <p className="mt-6 text-center text-[10.5px] uppercase tracking-[0.22em] text-chrome-700">
        Web Relay · {user ? roleTitle : "—"}
      </p>
    </div>
  );
}
