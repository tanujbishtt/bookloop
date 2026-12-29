import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { AuthListingDTO, CursorPage, PublicUserProfile } from '@bookloop/shared';
import { apiFetch, ApiClientError } from '../../lib/api';
import { AppHeader } from '../../components/AppHeader';
import { SiteFooter } from '../../components/SiteFooter';
import { ListingCompactCard } from '../../components/ListingCard';
import {
  Button,
  Card,
  CompactBookCardSkeleton,
  EmptyState,
  ErrorState,
  Skeleton,
} from '../../components/ui';

export function SellerProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const profileQuery = useQuery({
    queryKey: ['public-profile', id],
    enabled: Boolean(id),
    retry: false,
    queryFn: () => apiFetch<PublicUserProfile>(`/api/v1/users/${id}/public`),
  });

  const listingsQuery = useInfiniteQuery({
    queryKey: ['seller-listings', id],
    enabled: Boolean(id) && Boolean(profileQuery.data),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => {
      const qs = pageParam ? `?cursor=${encodeURIComponent(pageParam)}` : '';
      return apiFetch<CursorPage<AuthListingDTO>>(`/api/v1/listings/by-seller/${id}${qs}`);
    },
    getNextPageParam: (last) => (last.hasMore ? (last.nextCursor ?? undefined) : undefined),
  });

  useEffect(() => {
    if (profileQuery.error instanceof ApiClientError && profileQuery.error.status === 401) {
      void navigate('/login', { replace: true });
    }
  }, [profileQuery.error, navigate]);

  const items = listingsQuery.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="flex min-h-[100svh] flex-col bg-notebook">
      <AppHeader />

      <main className="mx-auto w-full max-w-[1280px] flex-1 space-y-6 px-4 py-8 sm:px-6">
        {profileQuery.isLoading ? (
          <Card variant="calm" className="space-y-3">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-72" />
          </Card>
        ) : profileQuery.isError ? (
          <ErrorState
            message={
              profileQuery.error instanceof ApiClientError && profileQuery.error.status === 404
                ? 'Student profile not found.'
                : 'Could not load this profile.'
            }
            onRetry={() => void profileQuery.refetch()}
          />
        ) : profileQuery.data ? (
          <>
            <Card variant="calm" className="space-y-2">
              <h1 className="text-[2.25rem] leading-tight text-ink">{profileQuery.data.name}</h1>
              {profileQuery.data.campus ? (
                <p className="font-sans text-[0.9375rem] font-semibold text-ink/85">
                  {profileQuery.data.campus}
                </p>
              ) : null}
              {profileQuery.data.bio ? (
                <p className="max-w-[68ch] font-sans text-[0.96875rem] text-graphite">
                  {profileQuery.data.bio}
                </p>
              ) : null}
              <p className="font-mono text-[0.75rem] text-graphite">
                Member since {new Date(profileQuery.data.memberSince).getFullYear()}
              </p>
            </Card>

            <section className="space-y-4">
              <h2 className="text-[1.5rem] text-ink">Active listings</h2>
              {listingsQuery.isLoading ? (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  <CompactBookCardSkeleton />
                  <CompactBookCardSkeleton />
                </div>
              ) : items.length === 0 ? (
                <EmptyState
                  title="No active listings"
                  description="This student does not have any available books listed right now."
                />
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {items.map((listing) => (
                      <ListingCompactCard key={listing.id} listing={listing} />
                    ))}
                  </div>
                  {listingsQuery.hasNextPage ? (
                    <div className="flex justify-center pt-4">
                      <Button variant="ghost" onClick={() => void listingsQuery.fetchNextPage()}>
                        Load more
                      </Button>
                    </div>
                  ) : null}
                </>
              )}
            </section>
          </>
        ) : null}
      </main>

      <SiteFooter />
    </div>
  );
}
