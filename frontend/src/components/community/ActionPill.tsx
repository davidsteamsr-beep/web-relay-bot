import { motion, useReducedMotion, type MotionStyle } from "framer-motion";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "../../lib/cn";
import { haptic } from "../../lib/telegram";

interface ActionPillProps {
  label: string;
  icon: ReactNode;
  primary?: boolean;
  delay?: number;
  className?: string;
  style?: CSSProperties;
  disabled?: boolean;
  onClick: () => void;
  buttonRef?: (node: HTMLButtonElement | null) => void;
}

export function ActionPill({
  label,
  icon,
  primary = false,
  delay = 0,
  className,
  style,
  disabled = false,
  onClick,
  buttonRef,
}: ActionPillProps) {
  const reduce = useReducedMotion();

  return (
    <motion.button
      ref={buttonRef}
      type="button"
      disabled={disabled}
      initial={reduce ? false : { opacity: 0, y: 12, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
      onClick={() => {
        if (disabled) return;
        haptic(primary ? "medium" : "light");
        onClick();
      }}
      className={cn(
        "absolute z-30 pointer-events-auto inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full transition active:scale-[0.97] disabled:opacity-60",
        primary
          ? "h-[50px] bg-white px-6 text-[16px] font-semibold tracking-[-0.02em] text-black shadow-metal"
          : "h-[46px] border border-white/25 bg-white/[0.05] px-5 text-[14px] font-medium tracking-[-0.01em] text-white backdrop-blur-md",
        className,
      )}
      style={style as MotionStyle}
    >
      {label}
      {icon}
    </motion.button>
  );
}
