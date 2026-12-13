import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, RefreshCw } from "lucide-react";
import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ActionPill } from "../components/community/ActionPill";
import { Connectors, type ConnectorLine } from "../components/community/Connectors";
import { ObjectSprite } from "../components/community/ObjectSprite";
import { Button, Sheet } from "../components/ui";
import { openTelegramLink } from "../lib/telegram";
import type { Community } from "../lib/types";

const asset = (file: string) => `${import.meta.env.BASE_URL}community/${file}`;

type ObjectKey = "blister" | "pendant" | "foil" | "clip";
type Side = "left" | "right";

interface ObjectSpec {
  key: ObjectKey;
  file: string;
  aspect: number;
  top: number;
  side: Side;
  offset: string;
  width: string;
  /** Нижняя граница в px: на коротких экранах проценты сжимаются сильнее, чем нужно. */
  minTop?: number;
  float: number;
  duration: number;
  delay: number;
  /** Точка, в которую упирается пунктир (доли от бокса спрайта). */
  anchor: { x: number; y: number };
}

const OBJECTS: ObjectSpec[] = [
  {
    key: "blister",
    file: "blister.png",
    aspect: 1.6901,
    top: 21,
    side: "right",
    offset: "2%",
    width: "clamp(112px, 35vw, 156px)",
    minTop: 176,
    float: 9,
    duration: 12,
    delay: 0,
    anchor: { x: 0.05, y: 0.62 },
  },
  {
    key: "pendant",
    file: "pendant.png",
    aspect: 2.2517,
    top: 37,
    side: "left",
    offset: "3%",
    width: "clamp(108px, 33vw, 150px)",
    float: 11,
    duration: 14,
    delay: 0.6,
    anchor: { x: 0.96, y: 0.42 },
  },
  {
    key: "foil",
    file: "foil.png",
    aspect: 1.4659,
    top: 58,
    side: "right",
    offset: "3%",
    width: "clamp(110px, 34vw, 156px)",
    float: 8,
    duration: 13,
    delay: 1.2,
    anchor: { x: 0.04, y: 0.55 },
  },
  {
    key: "clip",
    file: "clip.png",
    aspect: 2.3937,
    top: 82,
    side: "left",
    offset: "3%",
    width: "clamp(94px, 28vw, 132px)",
    float: 12,
    duration: 15,
    delay: 1.8,
    anchor: { x: 0.72, y: 0.03 },
  },
];

interface PillSpec {
  key: string;
  label: string;
  objectKey: ObjectKey;
  side: Side;
  top: number;
  primary?: boolean;
}

const PILLS: PillSpec[] = [
  { key: "join", label: "Вступить", objectKey: "blister", side: "left", top: 22.5, primary: true },
  { key: "inside", label: "что внутри", objectKey: "pendant", side: "right", top: 45 },
  { key: "reviews", label: "отзывы", objectKey: "foil", side: "left", top: 60.5 },
  { key: "ask", label: "задать вопрос", objectKey: "clip", side: "right", top: 73.5 },
];

export function CommunityPage({
  data,
  refreshing,
  onRefresh,
}: {
  data: Community;
  refreshing: boolean;
  onRefresh: () => Promise<void>;
}) {
  const pending = data.membership === "pending";
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const pillRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const spriteRefs = useRef<Record<string, HTMLImageElement | null>>({});
  const [lines, setLines] = useState<ConnectorLine[]>([]);
  const linesRef = useRef<ConnectorLine[]>([]);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [insideOpen, setInsideOpen] = useState(false);

  const measure = useCallback(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const rect = scene.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const next: ConnectorLine[] = [];
    for (const pill of PILLS) {
      const pillEl = pillRefs.current[pill.key];
      const spriteEl = spriteRefs.current[pill.objectKey];
      if (!pillEl || !spriteEl) continue;

      const p = pillEl.getBoundingClientRect();
      const s = spriteEl.getBoundingClientRect();
      if (!s.width || !s.height) continue;

      const object = OBJECTS.find((item) => item.key === pill.objectKey);
      const start = {
        x: (pill.side === "left" ? p.right : p.left) - rect.left,
        y: p.top + p.height / 2 - rect.top,
      };
      const end = {
        x: s.left - rect.left + s.width * (object?.anchor.x ?? 0.5),
        y: s.top - rect.top + s.height * (object?.anchor.y ?? 0.5),
      };

      next.push({ start, end });
    }

    const sameLines =
      linesRef.current.length === next.length &&
      linesRef.current.every((line, index) =>
        Math.abs(line.start.x - next[index].start.x) < 0.5 &&
        Math.abs(line.start.y - next[index].start.y) < 0.5 &&
        Math.abs(line.end.x - next[index].end.x) < 0.5 &&
        Math.abs(line.end.y - next[index].end.y) < 0.5,
      );
    if (!sameLines) {
      linesRef.current = next;
      setLines(next);
    }

    setSize((prev) =>
      prev.width === rect.width && prev.height === rect.height
        ? prev
        : { width: rect.width, height: rect.height },
    );
  }, []);

  useLayoutEffect(() => {
    measure();
    const scene = sceneRef.current;
    const observer = scene ? new ResizeObserver(() => measure()) : null;
    if (scene && observer) observer.observe(scene);
    window.addEventListener("resize", measure);
    void document.fonts?.ready.then(() => measure());
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure, data.membership]);

  const actions: Record<string, () => void> = {
    join: () => openTelegramLink(data.invite_url),
    inside: () => setInsideOpen(true),
    reviews: () => openTelegramLink(data.reviews_url),
    ask: () => openTelegramLink(data.support_url),
  };

  const primaryAction = () => {
    if (pending) {
      void onRefresh();
      return;
    }
    openTelegramLink(data.invite_url);
  };

  return (
    <div
      ref={sceneRef}
      className="relative mx-auto h-[100dvh] w-full max-w-[430px] overflow-hidden bg-black"
    >
      <div className="absolute inset-0 bg-[radial-gradient(90%_50%_at_50%_30%,rgba(255,255,255,0.05),transparent_72%)]" />

      {OBJECTS.map((object) => (
        <ObjectSprite
          key={object.key}
          src={asset(object.file)}
          delay={object.delay}
          float={object.float}
          duration={object.duration}
          spriteRef={(node) => {
            spriteRefs.current[object.key] = node;
          }}
          style={
            {
              top: object.minTop
                ? `max(${object.top}%, ${object.minTop}px)`
                : `${object.top}%`,
              [object.side]: object.offset,
              width: object.width,
              aspectRatio: String(object.aspect),
            } as CSSProperties
          }
        />
      ))}

      <Connectors lines={lines} size={size} />

      {/* Скрим под заголовком: держит контраст текста над металлическими объектами. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[5] h-[26%] bg-gradient-to-b from-black/95 via-black/60 to-transparent" />

      <div
        className="absolute left-5 z-20 text-[15px] font-medium tracking-[-0.01em] text-chrome-200"
        style={{ top: "calc(env(safe-area-inset-top, 0px) + 10px)" }}
      >
        {data.title}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-x-6 z-20 flex flex-col items-center text-center"
        style={{ top: "9%" }}
      >
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.3em] text-chrome-500 drop-shadow-[0_1px_10px_rgba(0,0,0,0.9)]">
          {data.kicker}
        </p>
        <h1 className="mt-2 text-[36px] font-semibold leading-none tracking-[-0.05em] text-white drop-shadow-[0_2px_18px_rgba(0,0,0,0.85)]">
          {data.title}
        </h1>
        <p className="mt-2.5 text-[13.5px] leading-snug text-chrome-400 drop-shadow-[0_1px_10px_rgba(0,0,0,0.95)]">
          {pending ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-white/70" />
              заявка на рассмотрении
            </span>
          ) : (
            data.meta
          )}
        </p>
      </motion.div>

      {PILLS.map((pill, index) => {
        const isPrimary = pill.primary === true;
        const label = isPrimary && pending ? "Проверить снова" : pill.label;
        const icon = isPrimary ? (
          pending ? (
            <RefreshCw className={refreshing ? "h-4 w-4 animate-spin" : "h-4 w-4"} strokeWidth={2.2} />
          ) : (
            <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} />
          )
        ) : pill.key === "inside" ? (
          <ArrowRight className="h-4 w-4" strokeWidth={2} />
        ) : (
          <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
        );

        return (
          <ActionPill
            key={pill.key}
            label={label}
            icon={icon}
            primary={isPrimary}
            delay={0.12 + index * 0.07}
            disabled={isPrimary && pending && refreshing}
            onClick={isPrimary ? primaryAction : actions[pill.key]}
            buttonRef={(node) => {
              pillRefs.current[pill.key] = node;
            }}
            style={
              {
                top: isPrimary ? `max(${pill.top}%, 152px)` : `${pill.top}%`,
                [pill.side]: pill.side === "left" ? "5%" : "4%",
              } as CSSProperties
            }
          />
        );
      })}

      <Sheet
        open={insideOpen}
        onClose={() => setInsideOpen(false)}
        title={data.inside.title}
        description={data.inside.intro}
        footer={<p className="text-[13.5px] leading-snug text-chrome-300">{data.inside.footer}</p>}
      >
        <ul className="space-y-5">
          {data.inside.items.map((item) => (
            <li key={item.title} className="flex gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-[15px]">
                {item.icon}
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-chrome-400">
                  {item.title}
                </p>
                <p className="mt-1 text-[14px] leading-relaxed text-chrome-200">{item.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </Sheet>
    </div>
  );
}

export function CommunityLoading() {
  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-black">
      <div className="flex gap-1.5">
        {[0, 1, 2].map((index) => (
          <motion.span
            key={index}
            animate={{ opacity: [0.18, 1, 0.18] }}
            transition={{ duration: 1.3, repeat: Infinity, delay: index * 0.16 }}
            className="h-[5px] w-[5px] rounded-full bg-white"
          />
        ))}
      </div>
      <p className="text-[13px] font-medium text-white/55">Открываем сообщество</p>
    </div>
  );
}

export function CommunityError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center bg-black px-6">
      <div className="glass w-full max-w-sm rounded-2xl p-5 text-center">
        <p className="text-[17px] font-semibold text-white">Не удалось загрузить</p>
        <p className="mt-1.5 text-[13.5px] leading-snug text-chrome-400">
          Проверьте соединение и попробуйте снова.
        </p>
        <Button full size="md" className="mt-4" onClick={onRetry}>
          Повторить
        </Button>
      </div>
    </div>
  );
}
