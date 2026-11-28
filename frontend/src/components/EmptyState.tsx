import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  text?: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, text, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center text-center gap-3 rounded-2xl border border-slate-200 bg-surface px-6 py-12">
      <span className="text-slate-400" aria-hidden="true">
        {icon}
      </span>
      <p className="text-base font-semibold text-ink">{title}</p>
      {text && <p className="text-sm text-muted max-w-sm">{text}</p>}
      {action}
    </div>
  );
}