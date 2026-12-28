import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  taped?: boolean | undefined;
  children: ReactNode;
}

export function Card({ taped = false, className = '', children, ...props }: CardProps) {
  return (
    <div
      className={[
        'rounded-[var(--radius-md)] border border-graphite/35 bg-paper p-5',
        'shadow-[var(--shadow-paper)]',
        taped ? 'sketch-tape mt-2' : '',
        className,
      ].join(' ')}
      {...props}
    >
      {children}
    </div>
  );
}
