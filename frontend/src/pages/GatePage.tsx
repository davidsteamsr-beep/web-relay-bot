import { RefreshCw } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "../components/ui";
import { haptic } from "../lib/telegram";

export function GatePage({
  error,
  onRetry,
  loading,
}: {
  error: string | null;
  onRetry: () => void;
  loading: boolean;
}) {
  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-black">
      <img
        src={`${import.meta.env.BASE_URL}splash.png`}
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover"
        style={{ transform: "translateY(calc(-1 * clamp(16px, 4dvh, 44px))) scale(1.08)" }}
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/45 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/85 to-transparent" />

      {loading && !error ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.25, duration: 0.5 }}
          className="absolute inset-x-0 top-[64%] flex flex-col items-center gap-3"
        >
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
          <p className="text-[13px] font-medium text-white/55">Подключаем защищённую сессию</p>
        </motion.div>
      ) : null}

      {error ? (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-x-5 bottom-24"
        >
          <div className="glass rounded-2xl p-4">
            <p className="text-[16px] font-semibold text-white">Не удалось войти</p>
            <p className="mt-1 text-[13px] leading-snug text-chrome-400">{error}</p>
            <Button
              full
              size="sm"
              className="mt-3"
              icon={<RefreshCw className="h-4 w-4" />}
              onClick={() => {
                haptic("medium");
                onRetry();
              }}
            >
              Повторить
            </Button>
          </div>
        </motion.div>
      ) : null}

      <div className="absolute inset-x-0 bottom-[calc(18px+env(safe-area-inset-bottom))] flex items-center justify-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.22em] text-white/35">
        Telegram Mini App
      </div>
    </div>
  );
}
