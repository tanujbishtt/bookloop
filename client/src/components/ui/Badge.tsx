import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'available' | 'reserved' | 'mono';

export interface BadgeProps {
  tone?: BadgeTone | undefined;
  children: ReactNode;
  className?: string | undefined;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-surface-soft text-ink border-graphite/60',
  // Ink blue (approved DESIGN.md color — pair with an icon and clear label).
  available: 'bg-ink/8 text-ink border-ink',
  // Highlighter yellow reserved for highlights/warnings with dark border and navy ink text.
  reserved: 'bg-highlighter text-ink border-graphite',
  mono: 'bg-surface-soft text-graphite border-graphite/50 font-mono text-[0.75rem]',
};

export function Badge({ tone = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1 rounded-[5px_8px_6px_7px/7px_5px_8px_6px] border px-2 py-0.5',
        'font-sans text-[0.8125rem] font-semibold leading-tight whitespace-nowrap',
        toneClasses[tone],
        className,
      ].join(' ')}
    >
      {children}
    </span>
  );
}
