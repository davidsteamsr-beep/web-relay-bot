import { AlertTriangle, ArrowRight, RefreshCw } from "lucide-react";
import { motion } from "framer-motion";
import { Background } from "../components/Background";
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
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden px-6 text-center">
      <Background />
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative"
      >
        <div className="relative mx-auto h-24 w-24">
          <div className="absolute inset-0 animate-pulse-soft rounded-full bg-white/10 blur-2xl" />
          <div className="relative h-full w-full overflow-hidden rounded-full bg-[radial-gradient(circle_at_32%_26%,#ffffff,#e6e6e6_16%,#9b9b9b_38%,#2a2a2a_68%,#050505_100%)] shadow-[inset_-12px_-16px_28px_rgba(0,0,0,0.85),inset_8px_6px_18px_rgba(255,255,255,0.55),0_30px_70px_rgba(0,0,0,0.9)]">
            <span className="absolute left-4 top-4 h-3 w-6 rounded-full bg-white/70 blur-[3px]" />
            <span className="absolute bottom-3 right-4 h-1.5 w-8 rounded-full bg-white/20 blur-[2px]" />
          </div>
        </div>
        <h1 className="chrome-text mt-7 text-[30px] font-semibold tracking-[0.22em]">WEB RELAY</h1>
        <p className="mt-2 text-[9px] font-medium uppercase tracking-[0.42em] text-chrome-600">
          creative agency · crm
        </p>
      </motion.div>

      {loading && !error ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="mt-12 flex flex-col items-center gap-3"
        >
          <div className="flex gap-1.5">
            {[0, 1, 2].map((index) => (
              <motion.span
                key={index}
                animate={{ opacity: [0.2, 1, 0.2] }}
                transition={{ duration: 1.2, repeat: Infinity, delay: index * 0.18 }}
                className="h-1 w-1 rounded-full bg-white"
              />
            ))}
          </div>
          <p className="text-[11px] tracking-wide text-chrome-500">Подключаем защищённую сессию</p>
        </motion.div>
      ) : null}

      {error ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass mt-10 w-full max-w-sm rounded-3xl p-5 text-left"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04]">
              <AlertTriangle className="h-4 w-4 text-chrome-300" />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-white">Не удалось открыть CRM</p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-chrome-400">{error}</p>
            </div>
          </div>
          <div className="mt-4 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3 text-[11px] leading-relaxed text-chrome-500">
            Откройте приложение через Telegram-бота. Для локальной разработки задайте
            {" "}
            <code className="rounded bg-white/5 px-1 py-0.5 text-[10px] text-chrome-300">
              VITE_DEV_AUTH_*
            </code>
            {" "}
            и{" "}
            <code className="rounded bg-white/5 px-1 py-0.5 text-[10px] text-chrome-300">DEV_AUTH_SECRET</code>.
          </div>
          <Button
            full
            className="mt-4"
            icon={<RefreshCw className="h-4 w-4" />}
            onClick={() => {
              haptic("medium");
              onRetry();
            }}
          >
            Попробовать снова
          </Button>
        </motion.div>
      ) : null}

      <div className="absolute bottom-7 flex items-center gap-2 text-[9px] uppercase tracking-[0.28em] text-chrome-700">
        <ArrowRight className="h-3 w-3" />
        Telegram Mini App
      </div>
    </div>
  );
}
