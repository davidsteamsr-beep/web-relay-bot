import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";
import { formatNumber } from "../lib/format";

export function Metal({ name, size = 40 }: { name: string; size?: number }) {
  return <img className="metal-object" src={import.meta.env.BASE_URL + "metal/" + name + ".webp"}
    alt="" width={size} height={size} draggable={false}/>;
}

export function Counter({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const previous = useRef(0);
  useEffect(() => {
    const node = ref.current;
    if (!node || reduce || node.closest("[hidden]")) {
      previous.current = value;
      return;
    }
    const from = previous.current;
    const start = performance.now();
    let frame = 0;
    function tick(now: number) {
      const t = Math.min(1, Math.max(0, (now - start) / 390));
      previous.current = Math.round(value + (from - value) * (1 - t) ** 3);
      node!.textContent = formatNumber(previous.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduce]);
  return <span ref={ref} className="tabular-nums">{formatNumber(value)}</span>;
}

export function Gauge({ value, max, label }: { value: number; max: number; label: string }) {
  const reduced = useReducedMotion();
  const portion = max > 0 ? Math.min(value / max, 1) : 0;
  return <div className="goal">
    <Metal name="gauge" size={84}/>
    <svg viewBox="0 0 84 84" aria-hidden>
      <circle cx="42" cy="42" r="37" fill="none" stroke="#0007" strokeWidth="3" />
      <motion.circle cx="42" cy="42" r="37" fill="none" stroke="white" strokeWidth="3"
        strokeLinecap="round" transform="rotate(-90 42 42)" strokeDasharray={Math.PI*74} initial={reduced ? false : { strokeDashoffset: Math.PI*74 }}
        animate={{ strokeDashoffset: Math.PI*74*(1-portion) }} transition={{ duration: reduced ? 0 : .45, ease: [0.2,.8,.2,1] }} />
    </svg>
    <div><strong><Counter value={value}/></strong><small>из {max}</small></div>
    <span>{label}</span>
  </div>;
}