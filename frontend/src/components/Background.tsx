export function Background() {
  return (
    <div className="app-bg" aria-hidden="true">
      <div className="ambient-grid" />
      <div
        className="orb animate-float"
        style={{ width: 220, height: 220, top: "-70px", right: "-60px", opacity: 0.32 }}
      />
      <div
        className="orb animate-float-slow"
        style={{ width: 320, height: 320, bottom: "-120px", left: "-120px", opacity: 0.22 }}
      />
      <div
        className="orb animate-float"
        style={{ width: 90, height: 90, top: "38%", left: "-30px", opacity: 0.14, animationDelay: "-4s" }}
      />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
    </div>
  );
}
