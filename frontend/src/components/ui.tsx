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
import type { Role, TransactionStatus } from "../lib/types";
import { initials, roleLabel } from "../lib/format";

/* ─────────────────────────── Buttons ─────────────────────────── */

type ButtonVariant = "metal" | "ghost" | "danger" | "plain";
type ButtonSize = "sm" | "md" | "lg";

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-9 rounded-xl px-3 text-[13px]",
  md: "h-11 rounded-2xl px-4 text-sm",
  lg: "h-12 rounded-2xl px-5 text-[15px]",
};

const buttonVariants: Record<ButtonVariant, string> = {
  metal: "btn-metal",
  ghost: "btn-ghost",
  danger:
    "inline-flex items-center justify-center gap-2 rounded-2xl border border-red-400/20 bg-red-500/[0.06] text-red-200/90 transition hover:border-red-400/35 hover:bg-red-500/10 active:scale-[0.985]",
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
        "font-medium tracking-[-0.01em] disabled:cursor-not-allowed disabled:opacity-45",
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
        "inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.035] text-chrome-300 transition hover:border-white/20 hover:bg-white/[0.07] hover:text-white active:scale-95 disabled:opacity-40",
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

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative h-8 w-8 overflow-hidden rounded-full bg-[radial-gradient(circle_at_32%_26%,#ffffff,#c9c9c9_26%,#4a4a4a_62%,#050505_100%)] shadow-[inset_-4px_-6px_12px_rgba(0,0,0,0.7),inset_3px_2px_8px_rgba(255,255,255,0.5),0_4px_14px_rgba(0,0,0,0.6)]">
        <span className="absolute left-1 top-1 h-2 w-3 rounded-full bg-white/70 blur-[2px]" />
      </div>
      <div className="leading-none">
        <p className={cn("chrome-text font-semibold tracking-[0.16em]", compact ? "text-[12px]" : "text-sm")}>
          WEB RELAY
        </p>
        {!compact ? (
          <p className="mt-1 text-[8px] font-medium uppercase tracking-[0.34em] text-chrome-600">
            creative agency
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  onBack,
  right,
  className,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-5 flex items-start gap-3", className)}>
      {onBack ? (
        <IconButton label="Назад" onClick={onBack} className="mt-0.5 shrink-0">
          <ChevronDown className="h-4 w-4 rotate-90" />
        </IconButton>
      ) : null}
      <div className="min-w-0 flex-1">
        {eyebrow ? <p className="label-caps mb-1.5">{eyebrow}</p> : null}
        <h1 className="text-[26px] font-semibold leading-[1.1] tracking-[-0.035em] text-white">{title}</h1>
        {subtitle ? <p className="mt-1.5 text-[13px] leading-relaxed text-chrome-500">{subtitle}</p> : null}
      </div>
      {right ? <div className="shrink-0">{right}</div> : null}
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
    <div className={cn("mb-3 flex items-center justify-between gap-3", className)}>
      <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-chrome-100">{title}</h2>
      {action}
    </div>
  );
}

/* ─────────────────────────── Badges ─────────────────────────── */

type BadgeTone = "neutral" | "silver" | "success" | "warn" | "danger" | "outline";

const badgeTones: Record<BadgeTone, string> = {
  neutral: "border-white/[0.08] bg-white/[0.04] text-chrome-300",
  silver:
    "border-white/20 bg-gradient-to-b from-white/15 to-white/[0.04] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]",
  success: "border-emerald-300/15 bg-emerald-400/[0.08] text-emerald-200/90",
  warn: "border-amber-300/15 bg-amber-400/[0.07] text-amber-200/85",
  danger: "border-red-400/20 bg-red-500/[0.08] text-red-200/90",
  outline: "border-white/[0.12] bg-transparent text-chrome-400",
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
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium tracking-[0.02em]",
        badgeTones[tone],
        className,
      )}
    >
      {dot ? <span className="h-1 w-1 rounded-full bg-current opacity-80" /> : null}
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

export function StatusBadge({ status }: { status: TransactionStatus }) {
  return (
    <Badge tone={status === "PAID" ? "success" : "warn"} dot>
      {status === "PAID" ? "Выплачено" : "Ожидает"}
    </Badge>
  );
}

/* ─────────────────────────── Avatar ─────────────────────────── */

const avatarSizes = {
  xs: "h-8 w-8 text-[10px]",
  sm: "h-10 w-10 text-[11px]",
  md: "h-12 w-12 text-[13px]",
  lg: "h-16 w-16 text-lg",
  xl: "h-20 w-20 text-xl",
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
        "relative shrink-0 rounded-full bg-gradient-to-br from-white/70 via-white/10 to-white/40 p-[1px]",
        avatarSizes[size],
        className,
      )}
    >
      <div className="relative h-full w-full overflow-hidden rounded-full bg-graphite">
        {photo && !failed ? (
          <img
            src={photo}
            alt=""
            loading="lazy"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.14),rgba(20,20,20,1)_70%)] font-semibold tracking-wide text-chrome-200">
            {initials(user)}
          </div>
        )}
      </div>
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
        onClick && "cursor-pointer transition hover:border-white/[0.16] active:scale-[0.99]",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-chrome-500">{label}</p>
        {Icon ? (
          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.06] bg-white/[0.03] text-chrome-500 transition group-hover:text-chrome-200">
            <Icon className="h-3.5 w-3.5" />
          </span>
        ) : null}
      </div>
      <p className="stat-value mt-3 text-[26px] leading-none">{value}</p>
      {hint ? <p className="mt-2 text-[11px] leading-snug text-chrome-500">{hint}</p> : null}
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
      <div className="flex min-w-0 items-center gap-2.5 text-[12.5px] text-chrome-400">
        {Icon ? <Icon className="h-3.5 w-3.5 shrink-0 text-chrome-600" /> : null}
        <span className="truncate">{label}</span>
      </div>
      <div className="flex shrink-0 items-center gap-2 text-[13px] font-medium text-chrome-100">
        {value}
        {trailing}
      </div>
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
      {label ? <span className="mb-2 block text-[12px] font-medium text-chrome-300">{label}</span> : null}
      {children}
      {error ? (
        <span className="mt-1.5 block text-[11px] text-red-300/90">{error}</span>
      ) : hint ? (
        <span className="mt-1.5 block text-[11px] leading-relaxed text-chrome-600">{hint}</span>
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
        <p className="text-[13px] font-medium text-chrome-100">{label}</p>
        {description ? <p className="mt-0.5 text-[11px] leading-relaxed text-chrome-600">{description}</p> : null}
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
          "relative h-7 w-12 shrink-0 rounded-full border transition-colors duration-300",
          checked
            ? "border-white/20 bg-gradient-to-r from-white/70 to-white/30"
            : "border-white/10 bg-white/[0.05]",
        )}
      >
        <motion.span
          layout
          transition={{ type: "spring", stiffness: 500, damping: 32 }}
          className={cn(
            "absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full shadow-md",
            checked ? "left-[24px] bg-white" : "left-[3px] bg-chrome-500",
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
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-chrome-600" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="input-dark h-11 py-0 pl-10 pr-10 text-[13px]"
      />
      {value ? (
        <button
          type="button"
          aria-label="Очистить"
          onClick={() => onChange("")}
          className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-chrome-500 transition hover:bg-white/5 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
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
        "no-scrollbar flex gap-1 overflow-x-auto rounded-2xl border border-white/[0.07] bg-white/[0.025] p-1",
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
              "relative flex-1 whitespace-nowrap rounded-xl px-3 py-2 text-[12px] font-medium transition",
              active
                ? "bg-gradient-to-b from-white/[0.16] to-white/[0.05] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]"
                : "text-chrome-500 hover:text-chrome-200",
            )}
          >
            {option.label}
            {typeof option.count === "number" ? (
              <span className={cn("ml-1.5 text-[10px]", active ? "text-chrome-300" : "text-chrome-600")}>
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
        "shrink-0 rounded-full border px-3.5 py-1.5 text-[11.5px] font-medium transition",
        active
          ? "border-white/20 bg-white/10 text-white"
          : "border-white/[0.07] bg-transparent text-chrome-500 hover:border-white/15 hover:text-chrome-200",
      )}
    >
      {children}
    </button>
  );
}

export function CopyField({
  value,
  label,
  emptyHint = "Ссылка недоступна — задайте BOT_USERNAME в конфигурации",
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
    <div className={cn("rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3", className)}>
      {label ? <p className="label-caps mb-2">{label}</p> : null}
      <div className="flex items-center gap-2">
        <p className={cn("min-w-0 flex-1 truncate font-mono text-[11.5px]", value ? "text-chrome-200" : "text-chrome-600")}>
          {value || emptyHint}
        </p>
        <button
          type="button"
          onClick={copy}
          disabled={!value}
          className={cn(
            "flex h-8 shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-[10.5px] font-medium transition",
            copied
              ? "border-emerald-300/20 bg-emerald-400/10 text-emerald-200"
              : "border-white/[0.1] bg-white/[0.04] text-chrome-300 hover:border-white/25 hover:text-white",
          )}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Готово" : "Копировать"}
        </button>
      </div>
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
        "flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/[0.08] bg-white/[0.012] px-6 py-10 text-center",
        className,
      )}
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.03]">
        <Icon className="h-5 w-5 text-chrome-500" />
      </div>
      <p className="text-[14px] font-medium text-chrome-100">{title}</p>
      {description ? <p className="mt-1.5 max-w-[280px] text-[12px] leading-relaxed text-chrome-500">{description}</p> : null}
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
              "glass relative flex max-h-[91dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[28px] border-b-0 pb-[env(safe-area-inset-bottom)]",
              className,
            )}
          >
            <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/20" />
            <div className="flex items-start justify-between gap-4 px-5 pb-4 pt-4">
              <div className="min-w-0">
                <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-white">{title}</h2>
                {description ? (
                  <p className="mt-1 text-[12px] leading-relaxed text-chrome-500">{description}</p>
                ) : null}
              </div>
              <IconButton label="Закрыть" onClick={onClose} className="-mr-1 -mt-1 h-9 w-9 shrink-0">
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
      <div className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3.5 text-[12px] leading-relaxed text-chrome-400">
        <span className="h-8 w-1 shrink-0 rounded-full bg-gradient-to-b from-white/70 to-white/10" />
        Действие будет записано в журнал активности. Его увидят все администраторы.
      </div>
    </Sheet>
  );
}

/* ─────────────────────────── Tabs context (shared) ─────────────────────────── */

export const TabContext = createContext<{ active: string } | null>(null);
export function useTabContext() {
  return useContext(TabContext);
}
