import type { ReactNode } from 'react';
import { AlertTriangle, Info } from 'lucide-react';

export interface HighlightNoticeProps {
  title: string;
  children: ReactNode;
  /** 'warning' uses highlighter yellow (#FFFFA5); 'info' uses neutral paper surface. */
  variant?: 'warning' | 'info' | undefined;
  className?: string | undefined;
}

/**
 * Notice box with irregular hand-drawn border and ink-blue offset shadow.
 * - warning: Highlighter yellow (#FFFFA5) + dark border (#333333) + navy ink text (#0E2A5C).
 * - info: Neutral paper surface (#EAE4D6) + dark border (#333333) + navy ink text (#0E2A5C).
 * Always includes an icon and explicit wording (never color alone).
 */
export function HighlightNotice({
  title,
  children,
  variant = 'warning',
  className = '',
}: HighlightNoticeProps) {
  const Icon = variant === 'warning' ? AlertTriangle : Info;
  const surfaceClass =
    variant === 'warning' ? 'bg-highlighter border-graphite' : 'bg-surface-soft border-graphite/70';

  return (
    <div
      role={variant === 'warning' ? 'note' : 'status'}
      className={[
        'sketch-notice flex items-start gap-3 border-[1.5px] p-4 text-ink shadow-[var(--shadow-ink)]',
        surfaceClass,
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
