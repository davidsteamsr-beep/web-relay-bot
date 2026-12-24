export function Background({ variant = "default" }: { variant?: "default" | "thermal" }) {
  if (variant === "thermal") {
    return (
      <div className="app-bg thermal-bg" aria-hidden="true">
        <div className="thermal-stage">
          <div className="thermal-bloom" />
          <div className="thermal-drip" />
          <div className="thermal-aura" />
          <div className="thermal-aura-2" />
        </div>
        <div className="thermal-mesh" />
        <div className="thermal-veil" />
      </div>
    );
  }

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
