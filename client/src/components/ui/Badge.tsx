import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'available' | 'reserved' | 'accent' | 'mono';

export interface BadgeProps {
  tone?: BadgeTone | undefined;
  children: ReactNode;
  className?: string | undefined;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-surface-soft text-ink border-graphite/40',
  available: 'bg-success-bg text-success border-success/50',
  reserved: 'bg-highlighter text-ink border-graphite',
  accent: 'bg-accent text-paper border-accent',
  mono: 'bg-surface-soft text-graphite border-graphite/40 font-mono text-[0.75rem]',
};

export function Badge({ tone = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-2 py-0.5',
        'font-sans text-[0.8125rem] font-semibold leading-tight whitespace-nowrap',
        toneClasses[tone],
        className,
      ].join(' ')}
    >
      {children}
    </span>
  );
}
