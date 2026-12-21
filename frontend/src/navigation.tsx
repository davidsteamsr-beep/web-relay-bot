import {
  Images,
  LayoutDashboard,
  Link2,
  MoreHorizontal,
  Phone,
  Send,
  Target,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "./lib/types";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  match?: string[];
  primary?: boolean;
}

const adminNav: NavItem[] = [
  { to: "/", label: "Обзор", icon: LayoutDashboard, end: true },
  { to: "/users", label: "Юзеры", icon: Users },
  { to: "/leads", label: "Лиды", icon: Target },
  { to: "/publications", label: "Работы", icon: Images },
  {
    to: "/more",
    label: "Ещё",
    icon: MoreHorizontal,
    match: ["/more", "/activity", "/settings", "/profile", "/lead-stats", "/referrals", "/bases"],
  },
];

const executorNav: NavItem[] = [
  { to: "/", label: "Главная", icon: LayoutDashboard, end: true },
  { to: "/publications", label: "Работы", icon: Images },
  { to: "/submit", label: "Отправить", icon: Send, primary: true },
  { to: "/referral", label: "Рефералка", icon: Link2 },
  { to: "/profile", label: "Профиль", icon: UserRound },
];

const managerNav: NavItem[] = [
  { to: "/", label: "Главная", icon: LayoutDashboard, end: true },
  { to: "/base", label: "База", icon: Phone },
  { to: "/leads", label: "Лиды", icon: Target },
  { to: "/referral", label: "Рефералка", icon: Link2 },
  { to: "/profile", label: "Профиль", icon: UserRound },
];

export function navigationForRole(role: Role): NavItem[] {
  if (role === "ADMIN") return adminNav;
  if (role === "EXECUTOR") return executorNav;
  return managerNav;
}
