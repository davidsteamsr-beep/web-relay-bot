import type { Role, UserBrief } from "./types";

const moneyFormatter = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

const compactMoneyFormatter = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  notation: "compact",
  maximumFractionDigits: 1,
});

const numberFormatter = new Intl.NumberFormat("ru-RU");

export function formatMoney(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return "0 ₽";
  return moneyFormatter.format(num);
}

export function formatMoneyCompact(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return "0 ₽";
  return compactMoneyFormatter.format(num);
}

export function formatNumber(value: number | null | undefined): string {
  return numberFormatter.format(Number(value ?? 0));
}

export function formatPercent(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  return `${Number.isInteger(num) ? num : num.toFixed(1)}%`;
}

export function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value: string | null | undefined, withTime = true): string {
  const date = parseDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "short",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  })
    .format(date)
    .replace(" г.", "");
}

export function formatFullDate(value: string | null | undefined): string {
  const date = parseDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function relativeTime(value: string | null | undefined): string {
  const date = parseDate(value);
  if (!date) return "—";
  const diff = Date.now() - date.getTime();
  if (diff < 60_000) return "сейчас";
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `${minutes} мин назад`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ч назад`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "вчера";
  if (days < 7) return `${days} дн назад`;
  return formatDate(value, false);
}

export function displayName(
  user:
    | {
        first_name?: string | null;
        last_name?: string | null;
        username?: string | null;
        telegram_id?: number | null;
      }
    | null,
): string {
  if (!user) return "Неизвестный";
  const name = [user.first_name ?? "", user.last_name ?? ""].join(" ").trim();
  if (name) return name;
  if (user.username) return `@${user.username}`;
  if (user.telegram_id) return `ID ${user.telegram_id}`;
  return "Пользователь";
}

export function initials(
  user:
    | {
        first_name?: string | null;
        last_name?: string | null;
        username?: string | null;
      }
    | null,
): string {
  if (!user) return "WR";
  const parts = [user.first_name ?? "", user.last_name ?? ""]
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  if (user.username) return user.username.slice(0, 2).toUpperCase();
  return "WR";
}

export function roleLabel(role: Role): string {
  return { NEW: "Новый", ADMIN: "Администратор", EXECUTOR: "Исполнитель", MANAGER: "Менеджер" }[role];
}

export function formatPhone(value: string | null | undefined): string {
  const digits = (value ?? "").replace(/\D/g, "");
  if (digits.length === 11 && (digits[0] === "7" || digits[0] === "8")) {
    return `+7 ${digits.slice(1, 4)} ${digits.slice(4, 7)}-${digits.slice(7, 9)}-${digits.slice(9)}`;
  }
  return value || "—";
}

export function pluralize(count: number, forms: [string, string, string]): string {
  const abs = Math.abs(count) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return forms[2];
  if (last > 1 && last < 5) return forms[1];
  if (last === 1) return forms[0];
  return forms[2];
}

export function truncate(text: string, max = 120): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

export function plural(
  count: number,
  one: string,
  few: string,
  many: string,
): string {
  return `${formatNumber(count)} ${pluralize(count, [one, few, many])}`;
}

export function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 6) return "Доброй ночи";
  if (hour < 12) return "Доброе утро";
  if (hour < 18) return "Добрый день";
  return "Добрый вечер";
}
