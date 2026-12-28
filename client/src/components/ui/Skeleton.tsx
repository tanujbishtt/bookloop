export interface SkeletonProps {
  className?: string | undefined;
}

/** Shimmer placeholder matching target layout dimensions (no circular spinners). */
export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`skeleton-shimmer rounded-[var(--radius-sm)] ${className}`}
    />
  );
}

export function BookCardSkeleton() {
  return (
    <div
      aria-label="Loading book card"
      role="status"
      className="rounded-[var(--radius-md)] border border-graphite/25 bg-paper p-4 shadow-[var(--shadow-paper)]"
    >
      <Skeleton className="h-40 w-full rounded-[var(--radius-sm)]" />
      <Skeleton className="mt-3 h-5 w-3/4" />
      <Skeleton className="mt-2 h-4 w-1/2" />
      <div className="mt-4 flex items-center justify-between gap-2">
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-8 w-24 rounded-[var(--radius-md)]" />
      </div>
    </div>
  );
}
