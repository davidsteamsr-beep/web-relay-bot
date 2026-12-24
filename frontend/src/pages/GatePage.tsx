import { useRef } from "react";
import { RefreshCw } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "../components/ui";
import { haptic } from "../lib/telegram";
import { useAmbientVideo } from "../lib/useAmbientVideo";

/**
 * Экран входа. Ни фона, ни подписей: по центру знак, внизу маленький
 * моргающий марк. Всё остальное — только если вход не удался.
 */
export function GatePage({
  error,
  onRetry,
}: {
  error: string | null;
  onRetry: () => void;
}) {
  const base = import.meta.env.BASE_URL;
  const videoRef = useRef<HTMLVideoElement>(null);

  useAmbientVideo(videoRef);

  return (
    <div className="gate">
      <div className="gate-center">
        <motion.img
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          src={`${base}logo-web-relay.png`}
          alt="Web Relay"
          draggable={false}
          className="gate-logo"
        />
      </div>

      {error ? (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="gate-error"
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
      ) : (
        <div className="gate-mark" aria-hidden="true">
          <img className="gate-mark__poster" src={`${base}gate-mark.jpg`} alt="" draggable={false} />
          <video
            ref={videoRef}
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
      )}
    </div>
  );
}
