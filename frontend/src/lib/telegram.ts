/** Обёртка над Telegram WebApp SDK. */

export function getTelegram(): TelegramWebApp | null {
  return window.Telegram?.WebApp ?? null;
}

export function initTelegram(): void {
  const tg = getTelegram();
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
    tg.disableVerticalSwipes?.();
    tg.setHeaderColor?.("#000000");
    tg.setBackgroundColor?.("#000000");
    tg.MainButton?.hide();
  } catch {
    // Старые версии клиента могут не поддерживать часть методов.
  }
}

export function getInitData(): string {
  return getTelegram()?.initData ?? "";
}

export function getTelegramUser(): TelegramWebAppUser | null {
  return getTelegram()?.initDataUnsafe?.user ?? null;
}

export function haptic(kind: "light" | "medium" | "heavy" | "success" | "error" | "warning" = "light"): void {
  const feedback = getTelegram()?.HapticFeedback;
  if (!feedback) return;
  try {
    if (kind === "success" || kind === "error" || kind === "warning") {
      feedback.notificationOccurred(kind);
    } else {
      feedback.impactOccurred(kind);
    }
  } catch {
    // no-op
  }
}

export function openTelegramLink(url: string): void {
  if (!url) return;
  const tg = getTelegram();
  if (tg?.openTelegramLink) {
    tg.openTelegramLink(url);
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

export function openExternalLink(url: string): void {
  if (!url) return;
  const tg = getTelegram();
  if (tg?.openLink) {
    tg.openLink(url);
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

/** Ссылка на системный дозвон: в ней только цифры и «+», иначе набор ломается. */
export function telLink(phone: string): string {
  return `tel:${(phone || "").replace(/[^\d+]/g, "")}`;
}

/**
 * Открывает системный дозвон.
 *
 * Telegram WebApp.openLink поддерживает только http/https и молча игнорирует
 * `tel:`, поэтому создаём настоящую ссылку и кликаем ею из пользовательского
 * жеста — так WebView передаёт номер системе.
 */
export function startPhoneCall(phone: string): void {
  const href = telLink(phone);
  if (href === "tel:") return;
  const link = document.createElement("a");
  link.href = href;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
  }
}

export function isTelegramEnvironment(): boolean {
  return Boolean(getTelegram()?.initData);
}

export function closeApp(): void {
  getTelegram()?.close();
}
