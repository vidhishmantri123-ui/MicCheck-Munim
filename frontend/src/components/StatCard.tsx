import type { ReactNode } from 'react';

export function StatCard({
  label,
  value,
  tone = 'default',
  hint,
}: {
  label: string;
  value: ReactNode;
  tone?: 'default' | 'owed' | 'ok' | 'warn';
  hint?: string;
}) {
  const toneCls =
    tone === 'owed'
      ? 'bg-red-50 border-owed/20 text-owed'
      : tone === 'ok'
        ? 'bg-primary-tint border-primary/20 text-primary-dark'
        : tone === 'warn'
          ? 'bg-amber-50 border-amber-200 text-amber-700'
          : 'bg-surface border-slate-200 text-ink';
  return (
    <div className={`rounded-2xl border p-4 shadow-sm ${toneCls}`}>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-70">
        {label}
      </p>
      <p className="mt-1 text-2xl font-bold leading-tight">{value}</p>
      {hint && <p className="mt-1 text-xs opacity-70">{hint}</p>}
    </div>
  );
}