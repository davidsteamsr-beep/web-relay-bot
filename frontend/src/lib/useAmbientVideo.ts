import { useEffect, type RefObject } from "react";

const WAKE_EVENTS = ["touchstart", "pointerdown", "click", "keydown", "scroll"] as const;
const RETRY_DELAYS = [250, 800, 1800, 3600] as const;

/**
 * Держит декоративное видео на ходу.
 *
 * Мобильные браузеры и вьюха Telegram режут автоплей: iOS — в режиме
 * экономии энергии, WebView — до первого касания. Поэтому запускаем сами,
 * повторяем пару раз с паузой, а если браузер отказал — пробуем ещё на
 * первом же действии и на возврате во вкладку. Ошибку глушим: это фон,
 * ломаться нечему.
 */
export function useAmbientVideo(ref: RefObject<HTMLVideoElement | null>, reduced = false) {
  useEffect(() => {
    const video = ref.current;
    if (!video || reduced) return;

    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");

    let stopped = false;
    const timers: number[] = [];

    const play = () => {
      if (stopped || document.hidden || !video.paused) return;
      const attempt = video.play();
      if (attempt) attempt.catch(() => {});
    };

    // Первый заход сразу, дальше — несколько попыток с нарастающей паузой:
    // к моменту, когда браузер догрузил данные, автоплей обычно уже можно.
    play();
    for (const delay of RETRY_DELAYS) {
      timers.push(window.setTimeout(play, delay));
    }

    const wake = () => play();
    for (const name of WAKE_EVENTS) {
      document.addEventListener(name, wake, { passive: true, capture: true });
    }

    const onVisible = () => {
      if (document.visibilityState === "visible") play();
      else video.pause();
    };
    document.addEventListener("visibilitychange", onVisible);

    // Как только появились данные — пробуем ещё раз.
    video.addEventListener("loadeddata", play);
    video.addEventListener("canplay", play);

    // Если браузер поставил видео на паузу сам (экономия, уход в фон) —
    // вернёмся, как только он разрешит.
    const onPause = () => {
      if (!stopped && document.visibilityState === "visible") {
        window.setTimeout(play, 400);
      }
    };
    video.addEventListener("pause", onPause);

    return () => {
      stopped = true;
      for (const timer of timers) window.clearTimeout(timer);
      for (const name of WAKE_EVENTS) {
        document.removeEventListener(name, wake, { capture: true });
      }
      document.removeEventListener("visibilitychange", onVisible);
      video.removeEventListener("loadeddata", play);
      video.removeEventListener("canplay", play);
      video.removeEventListener("pause", onPause);
    };
  }, [ref, reduced]);
}
