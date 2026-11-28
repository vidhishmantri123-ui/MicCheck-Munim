import type { ReactNode } from 'react';

type Tone = 'default' | 'owed' | 'ok' | 'warn' | 'info';

const TONE: Record<Tone, string> = {
  default: 'bg-slate-100 text-slate-600',
  owed: 'bg-red-100 text-owed',
  ok: 'bg-primary-tint text-primary-dark',
  warn: 'bg-amber-100 text-amber-700',
  info: 'bg-blue-100 text-blue-700',
};

export function Badge({
  children,
  tone = 'default',
}: {
  children: ReactNode;
  tone?: Tone;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE[tone]}`}
    >
      {children}
    </span>
  );
}