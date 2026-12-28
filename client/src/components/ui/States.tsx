import type { ReactNode } from 'react';
import { BookOpen, WifiOff } from 'lucide-react';
import { Button } from './Button';

export interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string | undefined;
  onAction?: (() => void) | undefined;
  icon?: ReactNode | undefined;
}

export function EmptyState({ title, description, actionLabel, onAction, icon }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-md)] border border-dashed border-graphite/50 bg-paper px-6 py-10 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-graphite/30 bg-surface-soft text-ink">
        {icon ?? <BookOpen className="h-6 w-6" aria-hidden="true" />}
      </div>
      <h3 className="text-[1.375rem] text-ink">{title}</h3>
      <p className="mt-1.5 max-w-[46ch] font-sans text-[0.9375rem] text-graphite">{description}</p>
      {actionLabel && onAction ? (
        <Button onClick={onAction} className="mt-5">
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}

export interface ErrorStateProps {
  title?: string | undefined;
  message: string;
  onRetry?: (() => void) | undefined;
}

export function ErrorState({
  title = 'Could not load this right now',
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center rounded-[var(--radius-md)] border border-error/60 bg-paper px-6 py-8 text-center shadow-[var(--shadow-paper)]"
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-error/40 bg-[#fae8e8] text-error">
        <WifiOff className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="text-[1.375rem] text-ink">{title}</h3>
      <p className="mt-1.5 max-w-[46ch] font-sans text-[0.9375rem] text-graphite">{message}</p>
      {onRetry ? (
        <Button variant="ghost" onClick={onRetry} className="mt-5">
          Try again
        </Button>
      ) : null}
    </div>
  );
}
