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

/** Matches the featured book card layout (photo, badges, title, author, condition, price + action). */
export function BookCardSkeleton() {
  return (
    <div
      aria-label="Loading book card"
      role="status"
      className="sketch-box border-[1.5px] border-graphite/35 bg-paper p-4 shadow-[var(--shadow-ink-sm)]"
    >
      <Skeleton className="aspect-[4/3] w-full rounded-[var(--radius-sm)]" />
      <div className="mt-3 flex gap-2">
        <Skeleton className="h-5 w-20" />
        <Skeleton className="h-5 w-24" />
      </div>
      <Skeleton className="mt-3 h-5 w-4/5" />
      <Skeleton className="mt-1.5 h-4 w-3/5" />
      <Skeleton className="mt-2 h-4 w-2/5" />
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-graphite/15 pt-3">
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-8 w-24 rounded-[var(--radius-md)]" />
      </div>
    </div>
  );
}

/** Matches the compact search-result card layout (thumbnail left, details right). */
export function CompactBookCardSkeleton() {
  return (
    <div
      aria-label="Loading search result"
      role="status"
      className="sketch-box flex gap-3 border-[1.5px] border-graphite/35 bg-paper p-3 shadow-[var(--shadow-ink-sm)]"
    >
      <Skeleton className="h-24 w-20 shrink-0 rounded-[var(--radius-sm)]" />
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
        <div>
          <Skeleton className="h-5 w-4/5" />
          <Skeleton className="mt-1 h-4 w-3/5" />
        </div>
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-5 w-14" />
          <Skeleton className="h-5 w-20" />
        </div>
      </div>
    </div>
  );
}
