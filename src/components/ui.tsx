import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "../utils/cn";

export const btn = {
  primary:
    "inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-violet-900/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50",
  ghost:
    "inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-zinc-300 transition hover:bg-white/5 hover:text-white disabled:opacity-40",
  soft: "inline-flex items-center justify-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-sm font-medium text-zinc-100 ring-1 ring-white/10 transition hover:bg-white/10 disabled:opacity-40",
  danger:
    "inline-flex items-center justify-center gap-2 rounded-xl bg-rose-500/85 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-500 disabled:opacity-50",
  icon: "grid h-9 w-9 place-items-center rounded-xl text-zinc-400 transition hover:bg-white/10 hover:text-white disabled:opacity-40",
};

export const field =
  "w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none transition focus:border-violet-400/60 focus:ring-2 focus:ring-violet-500/20";

export function NavItem({
  active,
  onClick,
  icon: Icon,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  count?: number;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm transition",
        active ? "bg-white/10 font-semibold text-white ring-1 ring-white/10" : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
      )}
    >
      <Icon className={cn("h-4 w-4 shrink-0", active && "text-violet-300")} />
      <span className="min-w-0 flex-1 truncate text-left">{label}</span>
      {typeof count === "number" && <span className="text-xs tabular-nums text-zinc-500">{count}</span>}
    </button>
  );
}

export function Chip({ active, onClick, children }: { active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition",
        active ? "bg-violet-500/20 text-violet-100 ring-violet-400/50" : "text-zinc-400 ring-white/10 hover:text-white"
      )}
    >
      {children}
    </button>
  );
}

export function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: readonly { value: string; label: string }[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="shrink-0 cursor-pointer rounded-full border border-white/10 bg-black/30 py-1.5 pl-3 pr-7 text-xs font-medium text-zinc-200 outline-none focus:border-violet-400/60"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} className="bg-ink-850">
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Modal({
  title,
  subtitle,
  children,
  onClose,
  zIndex = "z-[60]",
  narrow = false,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  onClose: () => void;
  zIndex?: string;
  narrow?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className={cn("fixed inset-0 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4", zIndex)} onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={cn(
          "pop glass-strong flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-ink-850 shadow-2xl sm:rounded-3xl",
          narrow ? "sm:max-w-md" : "sm:max-w-2xl"
        )}
      >
        <header className="flex items-start justify-between gap-4 border-b border-white/5 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-white">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-xs text-zinc-500">{subtitle}</p>}
          </div>
          <button onClick={onClose} className={btn.icon} aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="scroll-thin overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}
