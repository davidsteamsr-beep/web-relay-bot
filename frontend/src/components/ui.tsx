import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronDown,
  Copy,
  Loader2,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "../lib/cn";
import { haptic } from "../lib/telegram";
import type { Role } from "../lib/types";
import { initials, roleLabel } from "../lib/format";

/* ─────────────────────────── Buttons ─────────────────────────── */

type ButtonVariant = "metal" | "ghost" | "danger" | "plain";
type ButtonSize = "sm" | "md" | "lg";

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-9 rounded-[10px] px-3.5 text-[13px]",
  md: "h-11 rounded-xl px-4 text-[15px]",
  lg: "h-[50px] rounded-[14px] px-5 text-[16px]",
};

const buttonVariants: Record<ButtonVariant, string> = {
  metal: "btn-metal",
  ghost: "btn-ghost",
  danger:
    "inline-flex items-center justify-center gap-2 rounded-xl bg-[#ff453a]/12 text-[#ff6961] transition hover:bg-[#ff453a]/18 active:scale-[0.98]",
  plain: "inline-flex items-center justify-center gap-2 text-chrome-300 transition hover:text-white",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
  full?: boolean;
}

export function Button({
  variant = "metal",
  size = "md",
  loading = false,
  icon,
  full,
  className,
  children,
  disabled,
  onClick,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      onClick={(event) => {
        haptic("light");
        onClick?.(event);
      }}
      className={cn(
        buttonVariants[variant],
        buttonSizes[size],
        "font-medium tracking-[-0.01em] disabled:cursor-not-allowed",
        (disabled || loading) && variant !== "metal" && "opacity-45",
        full && "w-full",
        className,
      )}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      {...rest}
      onClick={(event) => {
        haptic("light");
        rest.onClick?.(event);
      }}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.08] text-chrome-200 transition hover:bg-white/[0.14] hover:text-white active:scale-95 disabled:opacity-40",
        className,
      )}
    >
      {children}
    </button>
  );
}

/* ─────────────────────────── Surfaces ─────────────────────────── */

export function Card({
  className,
  children,
  interactive,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return (
    <div
      {...rest}
      className={cn(
        "liquid-card p-5",
        interactive &&
          "cursor-pointer transition duration-300 hover:border-white/[0.16] hover:shadow-[0_24px_60px_-30px_rgba(255,255,255,0.12)] active:scale-[0.995]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  onBack,
  backLabel = "Назад",
  right,
  className,
}: {
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-5", className)}>
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          className="-ml-1 mb-2 flex items-center gap-0.5 text-[16px] font-medium text-white/90 transition active:opacity-60"
        >
          <ChevronDown className="h-[18px] w-[18px] rotate-90" strokeWidth={2.4} />
          {backLabel}
        </button>
      ) : null}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {eyebrow ? <p className="label-caps mb-1">{eyebrow}</p> : null}
          {title ? (
            <h1 className="text-[28px] font-semibold leading-[1.1] tracking-[-0.04em] text-white">{title}</h1>
          ) : null}
          {subtitle ? (
            <p className={cn("text-[13.5px] leading-snug text-chrome-500", title && "mt-1.5")}>{subtitle}</p>
          ) : null}
        </div>
        {right ? <div className="mt-1 shrink-0">{right}</div> : null}
      </div>
    </header>
  );
}

export function SectionHeader({
  title,
  action,
  className,
}: {
  title: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-2 flex items-center justify-between gap-3 px-1", className)}>
      <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-chrome-500">{title}</h2>
      {action}
    </div>
  );
}

/* ─────────────────────────── Badges ─────────────────────────── */

type BadgeTone = "neutral" | "silver" | "success" | "warn" | "danger" | "outline";

const badgeTones: Record<BadgeTone, string> = {
  neutral: "bg-white/[0.08] text-chrome-200",
  silver: "bg-white/[0.14] text-white",
  success: "bg-[#30d158]/15 text-[#30d158]",
  warn: "bg-[#ffd60a]/15 text-[#ffd60a]",
  danger: "bg-[#ff453a]/15 text-[#ff6961]",
  outline: "border border-white/[0.12] text-chrome-400",
};

export function Badge({
  children,
  tone = "neutral",
  dot,
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-[3px] text-[11px] font-semibold tracking-[-0.01em]",
        badgeTones[tone],
        className,
      )}
    >
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}

export function RoleBadge({ role }: { role: Role }) {
  const tone: BadgeTone =
    role === "ADMIN"
      ? "silver"
      : role === "EXECUTOR"
        ? "outline"
        : role === "NEW"
          ? "warn"
          : "neutral";
  return <Badge tone={tone}>{roleLabel(role)}</Badge>;
}

/* ─────────────────────────── Avatar ─────────────────────────── */

const avatarSizes = {
  xs: "h-8 w-8 text-[10px]",
  sm: "h-10 w-10 text-[11px]",
  md: "h-12 w-12 text-[13px]",
  lg: "h-16 w-16 text-lg",
  xl: "h-20 w-20 text-xl",
  "2xl": "h-[88px] w-[88px] text-[26px]",
};

export function Avatar({
  user,
  size = "md",
  className,
}: {
  user: { first_name: string | null; last_name?: string | null; username: string | null; photo_url?: string | null } | null;
  size?: keyof typeof avatarSizes;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const photo = user?.photo_url;
  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden rounded-full bg-[#3a3a3c] ring-1 ring-white/10",
        avatarSizes[size],
        className,
      )}
    >
      {photo && !failed ? (
        <img
          src={photo}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center font-semibold tracking-wide text-chrome-300">
          {initials(user)}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────── Stats ─────────────────────────── */

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  delay = 0,
  className,
  onClick,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  delay?: number;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      onClick={onClick}
      className={cn(
        "liquid-card group p-4",
        onClick && "cursor-pointer transition duration-200 hover:bg-[#232326] active:scale-[0.985]",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] font-medium text-chrome-500">{label}</p>
        {Icon ? (
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.06] text-chrome-400 transition group-hover:text-chrome-200">
            <Icon className="h-[15px] w-[15px]" strokeWidth={1.9} />
          </span>
        ) : null}
      </div>
      <p className="stat-value mt-2.5 text-[30px] leading-none">{value}</p>
      {hint ? <p className="mt-1.5 truncate text-[12px] leading-snug text-chrome-500">{hint}</p> : null}
    </motion.div>
  );
}

export function MetricRow({
  label,
  value,
  icon: Icon,
  trailing,
}: {
  label: string;
  value: ReactNode;
  icon?: LucideIcon;
  trailing?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="flex min-w-0 items-center gap-2.5 text-[14px] text-chrome-400">
        {Icon ? <Icon className="h-4 w-4 shrink-0 text-chrome-500" strokeWidth={1.8} /> : null}
        <span className="truncate">{label}</span>
      </div>
      <div className="flex shrink-0 items-center gap-2 text-[14px] font-medium text-white">
        {value}
        {trailing}
      </div>
    </div>
  );
}

/**
 * Плотная «рейка» из 2×N метрик в одной поверхности: заменяет сетку
 * одинаковых карточек, где каждая цифра соревнуется за внимание.
 */
export function MetricRail({
  items,
  className,
  variant = "default",
}: {
  items: Array<{
    label: string;
    value: ReactNode;
    hint?: ReactNode;
    icon?: LucideIcon;
    onClick?: () => void;
  }>;
  className?: string;
  variant?: "default" | "thermal";
}) {
  const thermal = variant === "thermal";
  return (
    <div
      className={cn(
        "grid grid-cols-2 overflow-hidden p-0",
        thermal ? "thermal-card" : "liquid-card",
        className,
      )}
    >
      {items.map((item, index) => {
        const Icon = item.icon;
        const body = (
          <>
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  "truncate",
                  thermal
                    ? "text-[13px] font-semibold text-[#f0dcc9]"
                    : "text-[12px] font-medium text-chrome-500",
                )}
              >
                {item.label}
              </span>
              {Icon ? (
                <Icon
                  className={cn(
                    "h-3.5 w-3.5 shrink-0",
                    thermal ? "text-[#ff6a2c]" : "text-chrome-700",
                  )}
                  strokeWidth={1.9}
                />
              ) : null}
            </div>
            <p
              className={cn(
                "mt-1.5 leading-none",
                thermal ? "thermal-stat text-[26px]" : "stat-value text-[22px]",
              )}
            >
              {item.value}
            </p>
            {item.hint ? (
              <p
                className={cn(
                  "mt-1 truncate text-[11.5px] leading-snug",
                  thermal ? "text-[#b98a75]" : "text-chrome-600",
                )}
              >
                {item.hint}
              </p>
            ) : null}
          </>
        );
        const shared = cn(
          "px-4 py-3.5 text-left",
          thermal
            ? cn(
                index > 1 && "border-t border-[#ff5a24]/25",
                index % 2 === 1 && "border-l border-[#ff5a24]/25",
              )
            : cn(
                index > 1 && "border-t border-white/[0.06]",
                index % 2 === 1 && "border-l border-white/[0.06]",
              ),
        );

        return item.onClick ? (
          <button
            key={item.label}
            type="button"
            onClick={() => {
              haptic("light");
              item.onClick?.();
            }}
            className={cn(
              shared,
              "transition",
              thermal ? "active:bg-[rgba(255,80,30,0.08)]" : "active:bg-white/[0.04]",
            )}
          >
            {body}
          </button>
        ) : (
          <div key={item.label} className={shared}>
            {body}
          </div>
        );
      })}
    </div>
  );
}

/* ─────────────────────────── Forms ─────────────────────────── */

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label?: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      {label ? <span className="mb-2 block text-[13px] font-medium text-chrome-300">{label}</span> : null}
      {children}
      {error ? (
        <span className="mt-1.5 block text-[12px] text-[#ff6961]">{error}</span>
      ) : hint ? (
        <span className="mt-1.5 block text-[12px] leading-snug text-chrome-600">{hint}</span>
      ) : null}
    </label>
  );
}

export function TextInput({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cn("input-dark", className)} />;
}

export function TextArea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} className={cn("input-dark min-h-[120px] resize-none leading-relaxed", className)} />;
}

export function Select({
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select {...rest} className={cn("input-dark appearance-none pr-10", className)}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-chrome-500" />
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-[15px] font-medium text-white">{label}</p>
        {description ? <p className="mt-0.5 text-[12px] leading-snug text-chrome-500">{description}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => {
          haptic("light");
          onChange(!checked);
        }}
        className={cn(
          "relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200",
          checked ? "bg-[#30d158]" : "bg-[#39393d]",
        )}
      >
        <motion.span
          layout
          transition={{ type: "spring", stiffness: 500, damping: 32 }}
          className={cn(
            "absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.35)]",
            checked ? "left-[22px]" : "left-[2px]",
          )}
        />
      </button>
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Поиск",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-chrome-500" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="input-dark h-10 py-0 pl-9 pr-9 text-[15px]"
      />
      {value ? (
        <button
          type="button"
          aria-label="Очистить"
          onClick={() => onChange("")}
          className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-chrome-500 transition hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: Array<{ value: T; label: string; count?: number }>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "no-scrollbar flex gap-1.5 overflow-x-auto [mask-image:linear-gradient(90deg,#000_0,#000_calc(100%-28px),transparent)]",
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => {
              haptic("light");
              onChange(option.value);
            }}
            className={cn(
              "relative shrink-0 whitespace-nowrap rounded-full px-3.5 py-[7px] text-[13px] font-medium transition",
              active
                ? "bg-white text-black"
                : "bg-[#1c1c1e] text-chrome-400 hover:text-white",
            )}
          >
            {option.label}
            {typeof option.count === "number" ? (
              <span className={cn("ml-1.5 text-[11px]", active ? "text-black/55" : "text-chrome-600")}>
                {option.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        haptic("light");
        onClick();
      }}
      className={cn(
        "shrink-0 rounded-full px-3.5 py-[7px] text-[13px] font-medium transition",
        active
          ? "bg-white text-black"
          : "bg-[#1c1c1e] text-chrome-400 hover:text-white",
      )}
    >
      {children}
    </button>
  );
}

export function CopyField({
  value,
  label,
  emptyHint = "Ссылка появится после настройки бота",
  className,
}: {
  value: string;
  label?: string;
  emptyHint?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  const copy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const area = document.createElement("textarea");
      area.value = value;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    setCopied(true);
    haptic("success");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className={cn("rounded-[14px] bg-[#1c1c1e] px-3.5 py-2.5", className)}>
      {label ? <p className="mb-1 text-[12px] text-chrome-500">{label}</p> : null}
      {value ? (
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-[14px] text-chrome-100">{value}</p>
          <button
            type="button"
            onClick={copy}
            className={cn(
              "flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold transition active:scale-95",
              copied
                ? "bg-[#30d158]/15 text-[#30d158]"
                : "bg-white text-black",
            )}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Готово" : "Копировать"}
          </button>
        </div>
      ) : (
        <p className="text-[13px] leading-snug text-chrome-600">{emptyHint}</p>
      )}
    </div>
  );
}

/* ─────────────────────────── States ─────────────────────────── */

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("h-5 w-5 animate-spin text-chrome-400", className)} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("shimmer rounded-2xl bg-white/[0.03]", className)} />;
}

export function ListSkeleton({ rows = 4, tall = false }: { rows?: number; tall?: boolean }) {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="liquid-card flex items-center gap-3 p-4">
          <Skeleton className="h-11 w-11 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-2/5 rounded-md" />
            <Skeleton className={cn("h-2.5 rounded-md", tall ? "w-4/5" : "w-1/3")} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-6 py-12 text-center",
        className,
      )}
    >
      <div className="relative mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-white/[0.09] bg-white/[0.03]">
        <span className="absolute -inset-[7px] rounded-full border border-dashed border-white/[0.09]" />
        <Icon className="h-[22px] w-[22px] text-chrome-300" strokeWidth={1.6} />
      </div>
      <p className="text-[15.5px] font-semibold tracking-[-0.01em] text-chrome-100">{title}</p>
      {description ? (
        <p className="mt-2 max-w-[280px] text-[12.5px] leading-relaxed text-chrome-500">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function LoadMore({
  hasMore,
  loading,
  onClick,
  total,
}: {
  hasMore: boolean;
  loading: boolean;
  onClick: () => void;
  total?: number;
}) {
  if (!hasMore) {
    return total && total > 0 ? (
      <p className="py-2 text-center text-[10px] uppercase tracking-[0.18em] text-chrome-700">
        Это все записи
      </p>
    ) : null;
  }
  return (
    <Button variant="ghost" full onClick={onClick} loading={loading} className="mt-1">
      Показать ещё
    </Button>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <EmptyState
      icon={X}
      title="Не удалось загрузить"
      description={message}
      action={
        onRetry ? (
          <Button variant="ghost" size="sm" onClick={onRetry}>
            Повторить
          </Button>
        ) : undefined
      }
    />
  );
}

/* ─────────────────────────── Sheet ─────────────────────────── */

export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  useEffect(() => {
    if (!open) return;
    document.body.classList.add("tg-scroll-lock");
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.classList.remove("tg-scroll-lock");
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[110] flex items-end justify-center">
          <motion.button
            type="button"
            aria-label="Закрыть"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-[6px]"
          />
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
            className={cn(
              "glass relative flex max-h-[91dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-[22px] border-x-0 border-b-0 pb-[env(safe-area-inset-bottom)]",
              className,
            )}
          >
            <div className="mx-auto mt-2 h-1 w-9 rounded-full bg-white/25" />
            <div className="flex items-start justify-between gap-4 px-5 pb-4 pt-3.5">
              <div className="min-w-0">
                <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-white">{title}</h2>
                {description ? (
                  <p className="mt-1 text-[13px] leading-snug text-chrome-500">{description}</p>
                ) : null}
              </div>
              <IconButton label="Закрыть" onClick={onClose} className="-mr-1 -mt-1 shrink-0">
                <X className="h-4 w-4" />
              </IconButton>
            </div>
            <div className="hairline" />
            <div className="no-scrollbar flex-1 overflow-y-auto px-5 py-4">{children}</div>
            {footer ? (
              <>
                <div className="hairline" />
                <div className="px-5 py-4">{footer}</div>
              </>
            ) : null}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

export function ConfirmSheet({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Подтвердить",
  loading,
  danger,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  loading?: boolean;
  danger?: boolean;
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      description={message}
      footer={
        <div className="flex gap-2">
          <Button variant="ghost" full onClick={onClose} disabled={loading}>
            Отмена
          </Button>
          <Button variant={danger ? "danger" : "metal"} full onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <p className="pb-2 text-[13px] leading-snug text-chrome-500">
        Действие сохранится в журнале.
      </p>
    </Sheet>
  );
}

/* ─────────────────────────── Tabs context (shared) ─────────────────────────── */

export const TabContext = createContext<{ active: string } | null>(null);
export function useTabContext() {
  return useContext(TabContext);
}
