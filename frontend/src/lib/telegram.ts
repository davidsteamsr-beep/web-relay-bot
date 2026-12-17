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
 * `tel:`, а обычный `<a href="tel:">` внутри WebView/iframe не всегда
 * обрабатывается. `window.open` из пользовательского жеста — единственный
 * способ, который передаёт номер системному диалеру и в приложениях Telegram,
 * и в мобильных браузерах.
 */
export function startPhoneCall(phone: string): void {
  const href = telLink(phone);
  if (href === "tel:") return;

  try {
    window.open(href, "_blank", "noopener,noreferrer");
    return;
  } catch {
    // Некоторые WebView бросают исключение на нестандартной схеме.
  }

  const link = document.createElement("a");
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
  }
}

/** Копирует текст в буфер обмена (с запасным путём для старых WebView). */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Буфер может быть недоступен без разрешения — пробуем ниже.
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

export function isTelegramEnvironment(): boolean {
  return Boolean(getTelegram()?.initData);
}

export function closeApp(): void {
  getTelegram()?.close();
}
