import {
  CircleDollarSign,
  Images,
  LayoutDashboard,
  Link2,
  MoreHorizontal,
  Send,
  Target,
  UserRound,
  Users,
  Wallet,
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
  { to: "/publications", label: "Работы", icon: Images },
  { to: "/referrals", label: "Рефералы", icon: CircleDollarSign },
  {
    to: "/more",
    label: "Ещё",
    icon: MoreHorizontal,
    match: ["/more", "/activity", "/settings", "/profile"],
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
  { to: "/leads", label: "Лиды", icon: Target },
  { to: "/referral", label: "Рефералка", icon: Link2 },
  { to: "/earnings", label: "Начисления", icon: Wallet },
  { to: "/profile", label: "Профиль", icon: UserRound },
];

export function navigationForRole(role: Role): NavItem[] {
  if (role === "ADMIN") return adminNav;
  if (role === "EXECUTOR") return executorNav;
  return managerNav;
}
