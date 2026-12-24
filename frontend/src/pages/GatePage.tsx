import { useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "../components/ui";
import { cn } from "../lib/cn";
import { haptic } from "../lib/telegram";
import { useAmbientVideo } from "../lib/useAmbientVideo";

/** Мягкий разгон: сначала почти незаметно, к концу — уверенно. */
const GLIDE = [0.16, 1, 0.3, 1] as const;

/**
 * Экран входа. Ни фона, ни подписей: по центру знак, внизу маленький
 * марк. Появление — световое пятно, расходящееся кольцо, знак выплывает
 * из размытия, по нему проходит блик, затем проявляется марк.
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
  const [markPlaying, setMarkPlaying] = useState(false);

  useAmbientVideo(videoRef);

  return (
    <div className="gate">
      <div className="gate-center">
        <div className="gate-lockup">
          <motion.span
            className="gate-halo"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: [0, 0.7, 0.42], scale: 1 }}
            transition={{ duration: 1.9, delay: 0.05, times: [0, 0.45, 1], ease: "easeOut" }}
          />
          <motion.span
            className="gate-ring"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: [0, 0.55, 0], scale: [0.5, 1.05, 1.35] }}
            transition={{ duration: 2.2, delay: 0.15, times: [0, 0.35, 1], ease: "easeOut" }}
          />
          <motion.img
            initial={{ opacity: 0, scale: 1.07, filter: "blur(18px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            transition={{ duration: 1.25, delay: 0.12, ease: GLIDE }}
            src={`${base}logo-web-relay.png`}
            alt="Web Relay"
            draggable={false}
            className="gate-logo"
          />
          <motion.span
            className="gate-beam"
            initial={{ x: "-130%", opacity: 0 }}
            animate={{ x: "230%", opacity: [0, 0.85, 0] }}
            transition={{ duration: 1.4, delay: 0.7, times: [0, 0.45, 1], ease: "easeInOut" }}
          />
        </div>
      </div>

      {error ? (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: GLIDE }}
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
        <div className="gate-mark-wrap">
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 1, delay: 1.5, ease: GLIDE }}
            className="gate-mark"
            aria-hidden="true"
          >
            <div className={cn("gate-mark__spin", !markPlaying && "gate-mark__spin--spin")}>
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
                onPlaying={() => setMarkPlaying(true)}
                onPause={() => setMarkPlaying(false)}
              />
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
