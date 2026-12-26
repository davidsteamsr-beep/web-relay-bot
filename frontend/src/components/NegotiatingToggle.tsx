import { Check } from "lucide-react";
import { cn } from "../lib/cn";
import { haptic } from "../lib/telegram";

/**
 * Галочка «Переговариваем» на активном демо-лиде.
 * Заполненный кружок означает, что менеджер ведёт переговоры по демо.
 */
export function NegotiatingToggle({
  value,
  busy,
  onToggle,
}: {
  value: boolean;
  busy: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      aria-pressed={value}
      onClick={() => {
        haptic("light");
        onToggle();
      }}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition active:scale-[0.99] disabled:opacity-60",
        value ? "bg-[#e1e1e1]/12" : "bg-white/[0.05]",
      )}
    >
      <span
        className={cn(
          "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition",
          value ? "border-[#e1e1e1] bg-[#e1e1e1] text-black" : "border-white/25 text-transparent",
        )}
      >
        <Check className="h-3 w-3" strokeWidth={3.2} />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block text-[13px] font-semibold",
            value ? "text-[#e1e1e1]" : "text-chrome-300",
          )}
        >
          Переговариваем
        </span>
        <span className="mt-0.5 block text-[11px] leading-snug text-chrome-600">
          {value
            ? "Отмечено — вы ведёте переговоры по демо"
            : "Отметьте, когда начнёте переговоры по демо"}
        </span>
      </span>
      {busy ? <span className="shrink-0 text-[11px] text-chrome-500">…</span> : null}
    </button>
  );
}
