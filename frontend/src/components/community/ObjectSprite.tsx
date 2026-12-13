import { motion, useReducedMotion, type MotionStyle } from "framer-motion";
import type { CSSProperties } from "react";
import { cn } from "../../lib/cn";

interface ObjectSpriteProps {
  src: string;
  alt?: string;
  className?: string;
  style?: CSSProperties;
  delay?: number;
  float?: number;
  duration?: number;
  spriteRef?: (node: HTMLImageElement | null) => void;
  onLoad?: () => void;
}

/** 3D-объект сцены: мягко парит на чёрном фоне. */
export function ObjectSprite({
  src,
  alt = "",
  className,
  style,
  delay = 0,
  float = 10,
  duration = 11,
  spriteRef,
  onLoad,
}: ObjectSpriteProps) {
  const reduce = useReducedMotion();

  return (
    <motion.img
      ref={spriteRef}
      src={src}
      alt={alt}
      draggable={false}
      onLoad={onLoad}
      className={cn("pointer-events-none absolute select-none mix-blend-screen", className)}
      style={style as MotionStyle}
      animate={reduce ? undefined : { y: [0, -float, 0] }}
      transition={{ duration, repeat: Infinity, ease: "easeInOut", delay }}
    />
  );
}
