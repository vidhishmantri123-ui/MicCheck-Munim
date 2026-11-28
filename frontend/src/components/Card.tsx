import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = '' }: CardProps) {
  return (
    <div
      className={`rounded-2xl bg-surface border border-slate-200/80 shadow-sm p-5 ${className}`}
    >
      {children}
    </div>
  );
}
