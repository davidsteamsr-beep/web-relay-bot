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
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-white/10 bg-white/[0.04]">
          <Hourglass className="h-7 w-7 text-chrome-300" />
        </div>
        <h1 className="mt-5 text-[24px] font-semibold tracking-[-0.02em] text-white">Доступ ещё не выдан</h1>
        <p className="mt-2 text-[12.5px] leading-relaxed text-chrome-500">
          {user ? `Вы в списке «Новые», ${displayName(user)}. ` : "Вы в списке «Новые». "}
          Администратор назначит роль — и разделы откроются автоматически.
        </p>

        <div className="glass mt-6 rounded-3xl p-4 text-left">
          <p className="text-[9px] font-medium uppercase tracking-[0.24em] text-chrome-600">Что дальше</p>
          <ol className="mt-2.5 space-y-2 text-[12px] leading-relaxed text-chrome-400">
            <li>1. Администратор видит вас в разделе «Юзеры → Новые».</li>
            <li>2. Он нажимает на вас и выдаёт роль.</li>
            <li>3. Нажмите «Проверить снова» или откройте приложение заново.</li>
          </ol>
        </div>

        <Button
          full
          className="mt-5"
          loading={checking}
          icon={<RefreshCw className="h-4 w-4" />}
          onClick={() => void checkAgain()}
        >
          Проверить снова
        </Button>
      </motion.div>
    </div>
  );
}
