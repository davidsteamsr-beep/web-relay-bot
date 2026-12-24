import { useEffect, type RefObject } from "react";

const WAKE_EVENTS = ["touchstart", "pointerdown", "click", "keydown", "scroll"] as const;

/**
 * Держит декоративное видео на ходу.
 *
 * Мобильные браузеры и вьюха Telegram режут автоплей: iOS — в режиме
 * экономии энергии, WebView — до первого касания. Поэтому запускаем сами,
 * а если браузер отказал — пробуем ещё раз на первом же действии и на
 * возврате во вкладку. Ошибку глушим: это фон, ломаться нечему.
 */
export function useAmbientVideo(ref: RefObject<HTMLVideoElement | null>) {
  useEffect(() => {
    const video = ref.current;
    if (!video) return;

    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");

    let stopped = false;

    const play = () => {
      if (stopped || !video.paused) return;
      const attempt = video.play();
      if (attempt) attempt.catch(() => {});
    };

    play();

    const wake = () => play();
    for (const name of WAKE_EVENTS) {
      document.addEventListener(name, wake, { passive: true, capture: true });
    }

    const onVisible = () => {
      if (document.visibilityState === "visible") play();
    };
    document.addEventListener("visibilitychange", onVisible);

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
      for (const name of WAKE_EVENTS) {
        document.removeEventListener(name, wake, { capture: true });
      }
      document.removeEventListener("visibilitychange", onVisible);
      video.removeEventListener("pause", onPause);
    };
  }, [ref]);
}
