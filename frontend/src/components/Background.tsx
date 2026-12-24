export function Background() {
  return (
    <div className="app-bg" aria-hidden="true">
      <img
        src={`${import.meta.env.BASE_URL}backdrop.png`}
        alt=""
        draggable={false}
        className="app-bg-image"
      />
      <div className="app-bg-veil" />
    </div>
  );
}
