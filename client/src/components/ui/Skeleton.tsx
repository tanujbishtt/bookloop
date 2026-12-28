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

/** Matches the real book card layout (photo, badges, title, author, price + action). */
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
        <Skeleton className="h-5 w-14" />
      </div>
      <Skeleton className="mt-3 h-5 w-4/5" />
      <Skeleton className="mt-1.5 h-4 w-3/5" />
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-graphite/15 pt-3">
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-8 w-24 rounded-[var(--radius-md)]" />
      </div>
    </div>
  );
}
