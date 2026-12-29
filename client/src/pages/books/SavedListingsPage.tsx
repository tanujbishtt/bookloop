import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { AuthListingDTO, CursorPage } from '@bookloop/shared';
import { apiFetch, ApiClientError } from '../../lib/api';
import { AppHeader } from '../../components/AppHeader';
import { SiteFooter } from '../../components/SiteFooter';
import { ListingCompactCard } from '../../components/ListingCard';
import { Button, CompactBookCardSkeleton, EmptyState, ErrorState } from '../../components/ui';

export function SavedListingsPage() {
  const navigate = useNavigate();

  const query = useInfiniteQuery({
    queryKey: ['saved-listings'],
    initialPageParam: undefined as string | undefined,
    retry: false,
    queryFn: ({ pageParam }) => {
      const qs = pageParam ? `?cursor=${encodeURIComponent(pageParam)}` : '';
      return apiFetch<CursorPage<AuthListingDTO>>(`/api/v1/listings/saved${qs}`);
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
        <h1 className="text-[2.5rem] leading-[1.12] text-ink">Saved books</h1>

        {query.isLoading ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            <CompactBookCardSkeleton />
            <CompactBookCardSkeleton />
            <CompactBookCardSkeleton />
          </div>
        ) : query.isError ? (
          <ErrorState message="Could not load saved books." onRetry={() => void query.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No saved books yet"
            description="Bookmark books while browsing so you can come back to them easily."
            actionLabel="Browse books"
            onAction={() => void navigate('/books')}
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
