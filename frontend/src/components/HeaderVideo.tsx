import { useReducedMotion } from "framer-motion";
import { useRef } from "react";
import { useAmbientVideo } from "../lib/useAmbientVideo";

/**
 * Чёрно-белый луп за шапкой. Живёт в фоновом слое, поэтому контент
 * всегда выше него, а нижний край растворяется в чёрном.
 * Постер держится под видео: пока кадр не отрисован — видно его.
 */
export function HeaderVideo() {
  const reduced = useReducedMotion();
  const base = import.meta.env.BASE_URL;
  const videoRef = useRef<HTMLVideoElement>(null);

  useAmbientVideo(videoRef, !!reduced);

  return (
    <div className="app-header-video" aria-hidden="true">
      <img className="app-header-video__poster" src={`${base}header-bw.jpg`} alt="" draggable={false} />
      {!reduced && <video
        ref={videoRef}
        className="app-header-video__media"
        src={`${base}header-bw.mp4`}
        poster={`${base}header-bw.jpg`}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        disablePictureInPicture
        tabIndex={-1}
      />}
      <div className="app-header-video__veil" />
    </div>
  );
}
