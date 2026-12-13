import { motion, useReducedMotion } from "framer-motion";

export interface ConnectorLine {
  start: { x: number; y: number };
  end: { x: number; y: number };
}

interface ConnectorsProps {
  lines: ConnectorLine[];
  size: { width: number; height: number };
}

/** Пунктирные линии от кнопок к объектам. */
export function Connectors({ lines, size }: ConnectorsProps) {
  const reduce = useReducedMotion();
  if (!lines.length || size.width <= 0) return null;

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible"
      viewBox={`0 0 ${size.width} ${size.height}`}
      fill="none"
    >
      {lines.map((line, index) => {
        const delay = 0.2 + index * 0.08;
        return (
          <motion.g
            key={index}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.45, delay, ease: "easeOut" }}
          >
            <line
              x1={line.start.x}
              y1={line.start.y}
              x2={line.end.x}
              y2={line.end.y}
              stroke="rgba(255,255,255,0.3)"
              strokeWidth={1.1}
              strokeDasharray="2 5"
              strokeLinecap="round"
            />
            <circle cx={line.end.x} cy={line.end.y} r={2.3} fill="rgba(255,255,255,0.6)" />
          </motion.g>
        );
      })}
    </svg>
  );
}
