import { motion } from "framer-motion";
import { Hourglass, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Background } from "../components/Background";
import { Button } from "../components/ui";
import { displayName } from "../lib/format";
import { haptic } from "../lib/telegram";
import { useAuth } from "../store/AuthContext";

export function PendingPage() {
  const { user, refreshMe } = useAuth();
  const [checking, setChecking] = useState(false);

  const checkAgain = async () => {
    haptic("medium");
    setChecking(true);
    try {
      await refreshMe();
    } catch {
      // Роль могла не прийти — просто остаёмся на этом экране.
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden px-6 text-center">
      <Background />
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-sm"
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#1c1c1e]">
          <Hourglass className="h-7 w-7 text-chrome-300" strokeWidth={1.8} />
        </div>
        <h1 className="mt-5 text-[28px] font-semibold leading-tight tracking-[-0.03em] text-white">
          Доступ ещё не выдан
        </h1>
        <p className="mt-2 text-[15px] leading-snug text-chrome-500">
          {user ? `${displayName(user)}, вы ` : "Вы "}в списке «Новые». Администратор назначит
          роль — разделы откроются сами.
        </p>

        <Button
          full
          size="lg"
          className="mt-6"
          loading={checking}
          icon={<RefreshCw className="h-4 w-4" />}
          onClick={() => void checkAgain()}
        >
          Проверить снова
        </Button>

        <p className="mt-4 text-[13px] leading-snug text-chrome-600">
          Откройте приложение заново после смены роли.
        </p>
      </motion.div>
    </div>
  );
}
