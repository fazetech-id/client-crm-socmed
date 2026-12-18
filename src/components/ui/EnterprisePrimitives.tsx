import React from 'react';

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-200">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-zinc-950">{title}</h1>
        {description && (
          <p className="text-[13px] text-zinc-500 mt-0.5">{description}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function MetricTile({
  label,
  value,
  subtext,
  delta,
  deltaTone = 'neutral',
  icon,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  delta?: string;
  deltaTone?: 'positive' | 'negative' | 'neutral';
  icon?: React.ReactNode;
}) {
  const deltaClass =
    deltaTone === 'positive'
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
      : deltaTone === 'negative'
      ? 'text-rose-700 bg-rose-50 border-rose-200'
      : 'text-zinc-600 bg-zinc-100 border-zinc-200';

  return (
    <div className="bg-white border border-zinc-200/90 rounded-lg p-4 flex flex-col justify-between hover:border-zinc-300 transition-colors">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-medium text-zinc-500">{label}</span>
        {icon && <span className="text-zinc-400">{icon}</span>}
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <span className="text-2xl font-semibold tracking-tight text-zinc-950 tabular-nums">
          {value}
        </span>
        {delta && (
          <span className={`text-[11px] font-medium px-1.5 py-0.5 rounded border tabular-nums ${deltaClass}`}>
            {delta}
          </span>
        )}
      </div>
      {subtext && <p className="text-[11px] text-zinc-500 mt-1.5 truncate">{subtext}</p>}
    </div>
  );
}

type BadgeTone = 'neutral' | 'info' | 'warning' | 'success' | 'danger' | 'accent';

const TONE_MAP: Record<BadgeTone, { pill: string; dot: string }> = {
  neutral: {
    pill: 'bg-zinc-100 text-zinc-700 border-zinc-200',
    dot: 'bg-zinc-500',
  },
  info: {
    pill: 'bg-sky-50 text-sky-700 border-sky-200',
    dot: 'bg-sky-500',
  },
  warning: {
    pill: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
  },
  success: {
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  danger: {
    pill: 'bg-rose-50 text-rose-700 border-rose-200',
    dot: 'bg-rose-500',
  },
  accent: {
    pill: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    dot: 'bg-indigo-500',
  },
};

export function StatusBadge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: BadgeTone;
}) {
  const style = TONE_MAP[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-md border ${style.pill}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
      {label}
    </span>
  );
}

export function Panel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-white border border-zinc-200/90 rounded-lg ${className}`}>
      {children}
    </div>
  );
}

export function PanelHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="px-4 py-3 border-b border-zinc-200/80 flex items-center justify-between gap-3">
      <div>
        <h2 className="text-[13px] font-semibold text-zinc-900">{title}</h2>
        {subtitle && <p className="text-[11px] text-zinc-500">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="p-4 space-y-2.5">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-9 rounded bg-zinc-100 animate-pulse"
        />
      ))}
    </div>
  );
}
