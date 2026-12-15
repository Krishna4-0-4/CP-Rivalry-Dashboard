import { AlertCircle, Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export function Card({ title, aside, className = "", children }: { title?: string; aside?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`card ${className}`}>
      {(title || aside) && (
        <header className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-lg font-bold">{title}</h2>}
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-muted" role="status">
      <Loader2 className="animate-spin" size={18} />
      {label}
    </div>
  );
}

export function ErrorBox({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : "Something went wrong";
  return (
    <div className="flex items-start gap-3 rounded-xl border border-bad/40 bg-bad/10 p-4 text-sm" role="alert">
      <AlertCircle className="mt-0.5 shrink-0 text-bad" size={18} />
      <span>{message}</span>
    </div>
  );
}

export function Empty({ title, hint, to, action }: { title: string; hint: string; to?: string; action?: string }) {
  return (
    <div className="card mx-auto max-w-xl text-center">
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-muted">{hint}</p>
      {to && action && (
        <Link to={to} className="btn-primary mt-5">
          {action}
        </Link>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-extrabold">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function Meter({ value, max = 100, color = "#ffb627", label }: { value: number; max?: number; color?: string; label?: string }) {
  const pct = Math.min(100, Math.max(0, (value / (max || 1)) * 100));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-ink" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export function Stat({ label, value, sub, color }: { label: string; value: ReactNode; sub?: ReactNode; color?: string }) {
  return (
    <div>
      <div className="text-sm text-muted">{label}</div>
      <div className="font-display text-3xl font-extrabold leading-tight" style={{ color }}>
        {value}
      </div>
      {sub && <div className="text-sm text-muted">{sub}</div>}
    </div>
  );
}
