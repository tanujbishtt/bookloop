import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** 'sketch' gives irregular hand-drawn borders & offset ink shadow; 'calm' stays straight for forms/admin. */
  variant?: 'sketch' | 'calm' | undefined;
  tilt?: 'none' | 'left' | 'right' | undefined;
  taped?: boolean | undefined;
  children: ReactNode;
}

export function Card({
  variant = 'sketch',
  tilt = 'none',
  taped = false,
  className = '',
  children,
  ...props
}: CardProps) {
  const borderClass =
    variant === 'calm'
      ? 'rounded-[var(--radius-md)] border border-graphite/40 shadow-[var(--shadow-ink-sm)]'
      : 'sketch-box border-[1.5px] border-graphite shadow-[var(--shadow-ink)]';

  const tiltClass =
    variant === 'calm' || tilt === 'none'
      ? ''
      : tilt === 'left'
        ? 'sketch-tilt-left'
        : 'sketch-tilt-right';

  return (
    <div
      className={[
        'bg-paper p-5',
        borderClass,
        tiltClass,
        taped ? 'sketch-tape mt-3' : '',
        className,
      ].join(' ')}
      {...props}
    >
      {children}
    </div>
  );
}
