import { useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../store/AuthContext";
import { RefreshCw } from "lucide-react";
import { Button } from "../components/ui";

const metal = import.meta.env.BASE_URL + "metal/";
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
      ctx?.drawImage(img, (frame%7)*384, Math.floor(frame/7)*384,384,384,0,0,384,384);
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
    atlas.src = metal + "spin.webp";
    const timeout = window.setTimeout(() => { fallback(); disposed = true; }, 1150);
    atlas.decode().then(() => {
      if (disposed || completed.current) return;
      window.clearTimeout(timeout);
      canvas.style.background = "";
      const begin = started.current ?? performance.now();
      started.current = begin;
      const flight = Math.max(performance.now(),begin+1510);
      let previous = -1;
      const spinTime = 1390;
      const animate = (now: number) => {
        const elapsed = Math.max(0,now-begin);
        const spin = clamp((elapsed - 120) / spinTime);
        const frame = Math.min(41, Math.floor(spin * 42));
        if (previous !== frame) {
          draw(atlas,frame);
          previous = frame;
        }
        const t = ready ? clamp((now-flight)/560) : 0;
        const k = t*t*(3-2*t);
        const target = t > 0 ? position() : { x: 0, y: 0, size: 0 };
        const size = Math.min(innerWidth*.67,innerHeight*.42,296) * (1-.18*(1-spin)**3);
        const cx = innerWidth/2, cy = innerHeight*.44;
        place(cx+(target.x-cx)*k + 34*Math.sin(k*Math.PI),
          cy+(target.y-cy)*k, size+(target.size-size)*k);
        canvas.style.opacity = String(clamp(elapsed/145));
        shade.style.opacity = String(1-clamp(k*1.35));
        shade.style.setProperty("--wordmark", String(1-clamp(k*3)));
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
