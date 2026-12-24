/**
 * Чёрно-белый луп за шапкой. Живёт в фоновом слое (z-index: -1),
 * поэтому контент всегда выше него, а нижний край растворяется в чёрном.
 * Постер держится под видео: пока кадр не отрисован и при reduced-motion
 * видно его, а не пустой прямоугольник.
 */
export function HeaderVideo() {
  const base = import.meta.env.BASE_URL;

  return (
    <div className="app-header-video" aria-hidden="true">
      <img className="app-header-video__poster" src={`${base}header-bw.jpg`} alt="" draggable={false} />
      <video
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
      />
      <div className="app-header-video__veil" />
    </div>
  );
}
