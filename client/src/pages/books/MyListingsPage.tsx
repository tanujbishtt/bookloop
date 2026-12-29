import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { AuthListingDTO, CursorPage } from '@bookloop/shared';
import { apiFetch, ApiClientError } from '../../lib/api';
import { AppHeader } from '../../components/AppHeader';
import { SiteFooter } from '../../components/SiteFooter';
import { ListingCompactCard } from '../../components/ListingCard';
import { Button, CompactBookCardSkeleton, EmptyState, ErrorState } from '../../components/ui';

export function MyListingsPage() {
  const navigate = useNavigate();

  const query = useInfiniteQuery({
    queryKey: ['my-listings'],
    initialPageParam: undefined as string | undefined,
    retry: false,
    queryFn: ({ pageParam }) => {
      const qs = pageParam ? `?cursor=${encodeURIComponent(pageParam)}` : '';
      return apiFetch<CursorPage<AuthListingDTO>>(`/api/v1/listings/mine${qs}`);
    },
    getNextPageParam: (last) => (last.hasMore ? (last.nextCursor ?? undefined) : undefined),
  });

  useEffect(() => {
    if (query.error instanceof ApiClientError && query.error.status === 401) {
      void navigate('/login', { replace: true });
    }
  }, [query.error, navigate]);

  const items = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="flex min-h-[100svh] flex-col bg-notebook">
      <AppHeader />

      <main className="mx-auto w-full max-w-[1280px] flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-[2.5rem] leading-[1.12] text-ink">My listings</h1>
          <Link
            to="/sell"
            className="sketch-btn inline-flex items-center justify-center border-[1.5px] border-ink bg-accent px-4 py-2.5 font-display text-[1.0625rem] leading-none text-paper whitespace-nowrap shadow-[var(--shadow-ink-sm)] hover:bg-accent-hover"
          >
            New listing
          </Link>
        </div>

        {query.isLoading ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            <CompactBookCardSkeleton />
            <CompactBookCardSkeleton />
            <CompactBookCardSkeleton />
          </div>
        ) : query.isError ? (
          <ErrorState
            message="Could not load your listings."
            onRetry={() => void query.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title="You have no listings yet"
            description="List textbooks from earlier semesters to sell or exchange them on campus."
            actionLabel="Sell a book"
            onAction={() => void navigate('/sell')}
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {items.map((listing) => (
                <ListingCompactCard key={listing.id} listing={listing} />
              ))}
            </div>
            {query.hasNextPage ? (
              <div className="flex justify-center pt-4">
                <Button variant="ghost" onClick={() => void query.fetchNextPage()}>
                  Load more
                </Button>
              </div>
            ) : null}
          </>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
