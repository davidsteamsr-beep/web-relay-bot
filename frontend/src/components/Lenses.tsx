import { useEffect } from "react";

const SELECTOR = [".tabbar", ".studio-pill", ".btn-metal", ".btn-ghost", ".studio-hero",
  ".liquid-card", ".studio-icon", ".studio-segment", ".input-dark", ".optic"].join(",");

/**
 * Нажатие оставляет световое пятно на металле.
 *
 * Здесь же раньше жил «хрусталь»: для каждой карточки строилась карта
 * смещения на canvas и вешался backdrop-filter: url(#lens). На телефоне
 * это пересчитывало SVG-фильтр под каждым элементом на каждом кадре видео
 * в шапке — отсюда и рывки. Дисперсию по-прежнему рисуют ::before/::after,
 * так что внешний вид тот же, а фильтра больше нет.
 */
export function Lenses() {
  useEffect(() => {
    let touched: HTMLElement | null = null;

    const release = () => {
      touched?.removeAttribute("data-touch");
      touched = null;
    };

    const press = (event: PointerEvent) => {
      release();
      if (!(event.target instanceof Element)) return;
      touched = event.target.closest<HTMLElement>(SELECTOR);
      if (!touched) return;
      const rect = touched.getBoundingClientRect();
      touched.style.setProperty("--hx", event.clientX - rect.left + "px");
      touched.style.setProperty("--hy", event.clientY - rect.top + "px");
      touched.dataset.touch = "true";
    };

    document.addEventListener("pointerdown", press, { passive: true });
    document.addEventListener("pointerup", release);
    document.addEventListener("pointercancel", release);
    return () => {
      document.removeEventListener("pointerdown", press);
      document.removeEventListener("pointerup", release);
      document.removeEventListener("pointercancel", release);
    };
  }, []);

  return null;
}
