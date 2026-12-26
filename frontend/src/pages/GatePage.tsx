import { useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../store/AuthContext";
import { RefreshCw } from "lucide-react";
import { Button } from "../components/ui";

const metal = import.meta.env.BASE_URL + "metal/";
// 42 intro frames, then 28 independent Cycles poses for the flight.
const FRAME = 320;
const INTRO_MS = 1510;
const FLIGHT_MS = 820;
const clamp = (x: number) => Math.min(1, Math.max(0, x));

// One canvas for both the title shot and the header. Only translation and
// size are interpolated in CSS space. All angles are rendered in Cycles.
export function GatePage({ ready, error, onRetry }: {
  ready: boolean; error: string | null; onRetry: () => void;
}) {
  const logo = useRef<HTMLCanvasElement>(null);
  const curtain = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const user = useAuth().user;
  const started = useRef<number | null>(null);
  const completed = useRef(false);
  const skipSpin = useRef(false);
  const lifted = useRef(false);

  useLayoutEffect(() => {
    const canvas = logo.current!;
    const shade = curtain.current!;
    const ctx = canvas.getContext("2d");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const slow = navigator.hardwareConcurrency <= 2 || (navigator as Navigator & {connection?: {saveData?: boolean}}).connection?.saveData;
    const dock = document.querySelector<HTMLElement>(".coin-dock");
    let raf = 0;
    let disposed = false;
    const place = (x: number, y: number, size: number) => {
      canvas.style.transform = "translate3d(" + (x-size/2) + "px," + (y-size/2) +
        "px,0) scale(" + size/256 + ")";
    };
    const position = () => {
      const box = dock?.getBoundingClientRect();
      return box ? { x: box.left + box.width/2 + scrollX, y: box.top + box.height/2 + scrollY, size: box.width } :
        { x: innerWidth/2, y: innerHeight*.42, size: Math.min(220,innerWidth*.58) };
    };
    const settle = () => {
      const target = position();
      place(target.x,target.y,target.size);
      canvas.style.opacity = "1";
      if (ready) {
        completed.current = true;
        shade.hidden = true;
        canvas.style.zIndex = "22";
        // Оболочка узнаёт, что штора ушла, и только тогда поднимает
        // остальные вкладки — сплеш не соревнуется с ними за кадры.
        if (!lifted.current) {
          lifted.current = true;
          window.dispatchEvent(new Event("relay:splash"));
        }
      }
    };
    const observer = window.ResizeObserver && new ResizeObserver(() => {
      if (completed.current || reduced) settle();
    });
    if (dock) observer?.observe(dock);
    const resize = () => { if (completed.current || reduced) settle(); };
    window.addEventListener("resize", resize);
    const cleanup = () => {
      disposed = true;
      cancelAnimationFrame(raf);
      observer?.disconnect();
      window.removeEventListener("resize", resize);
    };
    if (completed.current && ready) {
      settle();
      return cleanup;
    }
    shade.hidden = false;
    shade.style.removeProperty("--wordmark");
    shade.style.opacity = "1";
    canvas.style.zIndex = "210";
    if (!ready) completed.current = false;
    const still = new Image();
    still.src = metal + "coin.webp";
    const draw = (img: HTMLImageElement, frame: number) => {
      ctx?.clearRect(0,0,384,384);
      ctx?.drawImage(img, (frame%7)*FRAME, Math.floor(frame/7)*FRAME,FRAME,FRAME,0,0,384,384);
    };
    const fallback = () => {
      if (disposed) return;
      skipSpin.current = true;
      ctx?.clearRect(0,0,384,384);
      canvas.style.background = "center/contain no-repeat url(" + still.src + ")";
      settle();
    };
    if (!ctx || reduced || slow || skipSpin.current || error || !still.decode) {
      fallback();
      return cleanup;
    }
    const atlas = new Image();
    atlas.src = metal + "flight.webp";
    const timeout = ready ? window.setTimeout(() => { fallback(); disposed = true; }, 1500) : undefined;
    atlas.decode().then(() => {
      if (disposed || completed.current) return;
      window.clearTimeout(timeout);
      canvas.style.background = "";
      const begin = started.current ?? performance.now();
      started.current = begin;
      const flight = Math.max(performance.now(),begin+INTRO_MS);
      let previous = -1;
      const spinTime = INTRO_MS - 120;
      const animate = (now: number) => {
        const elapsed = Math.max(0,now-begin);
        const spin = clamp((elapsed - 120) / spinTime);
        const t = ready ? clamp((now - flight) / FLIGHT_MS) : 0;
        const frame = t > 0 ? 41 + Math.round(28 * t) : Math.min(41, Math.floor(spin * 42));
        if (previous !== frame) {
          draw(atlas,frame);
          previous = frame;
        }
        // Leave the hold with zero velocity. Bank outward, then coast into
        // the live dock along a quadratic arc with a short settling tail.
        const u = t + .22*t*(1-t);
        const k = u*u*(3-2*u);
        const target = t > 0 ? position() : { x: 0, y: 0, size: 0 };
        const size = Math.min(innerWidth*.67,innerHeight*.42,296) * (1-.18*(1-spin)**3);
        const cx = innerWidth/2, cy = innerHeight*.44;
        const arc = 2*k*(1-k);
        const rise = cy - target.y;
        const bank = Math.sign(cx-target.x)*Math.min(96,innerWidth*.22);
        const x = cx + (target.x-cx)*k + arc*((cx-target.x)*.5 + bank);
        const y = cy - rise*k - arc*rise*.24;
        const cushion = Math.sin(Math.PI*clamp((t-.72)/.28))**2;
        place(x, y, size + (target.size-size)*k - target.size*.055*cushion);
        canvas.style.opacity = String(clamp(elapsed/145));
        shade.style.opacity = String(1-clamp(k*1.18));
        shade.style.setProperty("--wordmark", String(1-clamp(t*5)));
        if (t === 1) {
          settle();
          atlas.removeAttribute("src");
        }
        else if (ready || spin < 1) raf = requestAnimationFrame(animate);
      };
      raf = requestAnimationFrame(animate);
    }).catch(fallback);
    return () => { window.clearTimeout(timeout); cleanup(); };
  }, [ready, error, user?.id, user?.role, pathname]);

  return <>
    <canvas ref={logo} className="coin" width="384" height="384" role="img" aria-label="Web Relay"/>
    <div className="curtain" ref={curtain}>
      <strong>WEB RELAY</strong>
      {error && <div className="login-error" role="alert">
        <p>{error}</p>
        <Button full icon={<RefreshCw size={16}/>} onClick={onRetry}>Повторить</Button>
      </div>}
    </div>
  </>;
}
