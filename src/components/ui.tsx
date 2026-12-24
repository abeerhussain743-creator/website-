import { cn } from "@/lib/format";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";

export function Button({
  variant = "primary",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "ai";
}) {
  const styles = {
    primary:
      "bg-brand text-white hover:bg-brand-strong shadow-sm disabled:opacity-50",
    secondary:
      "bg-white text-ink border border-line hover:border-line-strong hover:bg-slate-50 disabled:opacity-50",
    ghost: "bg-transparent text-ink-muted hover:bg-brand-soft hover:text-brand",
    danger: "bg-danger text-white hover:opacity-90",
    ai: "bg-ai text-white hover:opacity-90 shadow-sm",
  } as const;
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
        styles[variant],
        className,
      )}
      {...props}
    />
  );
}

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-faint outline-none focus:border-brand focus:ring-2 focus:ring-brand/20",
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-faint outline-none focus:border-brand focus:ring-2 focus:ring-brand/20",
        className,
      )}
      {...props}
    />
  );
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "brand" | "ai" | "success" | "danger" | "warning";
}) {
  const map = {
    neutral: "bg-slate-100 text-ink-muted",
    brand: "bg-brand-soft text-brand",
    ai: "bg-ai-soft text-ai",
    success: "bg-success-soft text-success",
    danger: "bg-danger-soft text-danger",
    warning: "bg-amber-50 text-amber-700",
  } as const;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tracking-wide",
        map[tone],
      )}
    >
      {children}
    </span>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="fade-up">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 max-w-2xl text-sm text-ink-muted">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="fade-up fade-up-delay-1 flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="card-surface flex flex-col items-start gap-3 p-8">
      <h3 className="text-lg font-semibold text-ink">{title}</h3>
      <p className="max-w-lg text-sm text-ink-muted">{description}</p>
      {action}
    </div>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "neutral" | "ai" | "success";
}) {
  return (
    <div className="card-surface p-4 fade-up">
      <div className="text-xs font-medium uppercase tracking-[0.08em] text-ink-faint">
        {label}
      </div>
      <div
        className={cn(
          "mt-2 font-display text-3xl font-semibold",
          tone === "ai" && "text-ai",
          tone === "success" && "text-success",
          tone === "neutral" && "text-ink",
        )}
      >
        {value}
      </div>
      {hint ? <div className="mt-1 text-xs text-ink-muted">{hint}</div> : null}
    </div>
  );
}
