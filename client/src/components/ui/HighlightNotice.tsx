import type { ReactNode } from 'react';
import { AlertTriangle, Info } from 'lucide-react';

export interface HighlightNoticeProps {
  title: string;
  children: ReactNode;
  variant?: 'warning' | 'info' | undefined;
  className?: string | undefined;
}

/**
 * Highlighter yellow (#FFFFA5) notice box.
 * Always pairs yellow with a dark border (#333333), navy ink text (#0E2A5C),
 * an icon, and clear words (never color alone).
 */
export function HighlightNotice({
  title,
  children,
  variant = 'warning',
  className = '',
}: HighlightNoticeProps) {
  const Icon = variant === 'warning' ? AlertTriangle : Info;
  return (
    <div
      role={variant === 'warning' ? 'note' : 'status'}
      className={[
        'flex items-start gap-3 rounded-[var(--radius-md)] border-[1.5px] border-graphite',
        'bg-highlighter p-4 text-ink shadow-[var(--shadow-paper)]',
        className,
      ].join(' ')}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-ink" aria-hidden="true" />
      <div className="min-w-0 font-sans text-[0.9375rem] leading-relaxed">
        <p className="font-bold text-ink">{title}</p>
        <div className="mt-0.5 text-ink">{children}</div>
      </div>
    </div>
  );
}
