import { RefreshCw } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "../components/ui";
import { haptic } from "../lib/telegram";

/**
 * Экран входа. Ничем не залит: чёрный грунт, по центру контурный знак
 * «Web Relay» с металлической плашкой «bot», внизу — маленький знак,
 * который моргает, пока идёт авторизация.
 */
export function GatePage({
  error,
  onRetry,
  loading,
}: {
  error: string | null;
  onRetry: () => void;
  loading: boolean;
}) {
  const base = import.meta.env.BASE_URL;

  return (
    <div className="gate">
      <div className="gate-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="gate-logo"
        >
          <span className="gate-logo__word">Web Relay</span>
          <span className="gate-logo__pill">bot</span>
        </motion.div>
      </div>

      <div className="gate-foot">
        <div className="gate-mark" aria-hidden="true">
          <img className="gate-mark__poster" src={`${base}gate-mark.jpg`} alt="" draggable={false} />
          <video
            className="gate-mark__video"
            src={`${base}gate-mark.mp4`}
            poster={`${base}gate-mark.jpg`}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            disablePictureInPicture
            tabIndex={-1}
          />
        </div>

        {loading && !error ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="flex flex-col items-center gap-2.5"
          >
            <div className="flex gap-1.5">
              {[0, 1, 2].map((index) => (
                <motion.span
                  key={index}
                  animate={{ opacity: [0.16, 1, 0.16] }}
                  transition={{ duration: 1.3, repeat: Infinity, delay: index * 0.16 }}
                  className="h-[5px] w-[5px] rounded-full bg-white"
                />
              ))}
            </div>
            <p className="text-[12.5px] font-medium tracking-[0.01em] text-white/45">
              Подключаем защищённую сессию
            </p>
          </motion.div>
        ) : null}

        {error ? (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="w-full"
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
      </div>
    </div>
  );
}
