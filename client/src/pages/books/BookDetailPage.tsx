import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Bookmark, MapPin, MessageSquare, Repeat2, Trash2 } from 'lucide-react';
import {
  formatInr,
  LISTING_CONDITION_LABELS,
  LISTING_TYPE_LABELS,
  type AuthListingDTO,
  type PublicListingDTO,
} from '@bookloop/shared';
import { apiFetch, ApiClientError } from '../../lib/api';
import { AppHeader } from '../../components/AppHeader';
import { SiteFooter } from '../../components/SiteFooter';
import { ListingStatusBadge } from '../../components/ListingCard';
import { TextbookCoverIllustration } from '../../components/SketchDoodles';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  HighlightNotice,
  Modal,
  Skeleton,
} from '../../components/ui';

function isAuthListing(item: PublicListingDTO | AuthListingDTO): item is AuthListingDTO {
  return 'isOwner' in item;
}

export function BookDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedPhoto, setSelectedPhoto] = useState(0);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const queryKey = ['listing', id];

  const {
    data: listing,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey,
    enabled: Boolean(id),
    queryFn: () => apiFetch<PublicListingDTO | AuthListingDTO>(`/api/v1/listings/${id}`),
  });

  // Optimistic save/unsave toggle with rollback on failure
  const saveMutation = useMutation({
    mutationFn: async (currentlySaved: boolean) => {
      if (currentlySaved) {
        return apiFetch<{ saved: false }>(`/api/v1/listings/${id}/save`, { method: 'DELETE' });
      }
      return apiFetch<{ saved: true }>(`/api/v1/listings/${id}/save`, { method: 'POST' });
    },
    onMutate: async (currentlySaved) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<PublicListingDTO | AuthListingDTO>(queryKey);
      if (previous && isAuthListing(previous)) {
        queryClient.setQueryData<AuthListingDTO>(queryKey, {
          ...previous,
          isSaved: !currentlySaved,
          savedCount: Math.max(0, previous.savedCount + (currentlySaved ? -1 : 1)),
        });
      }
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
      setActionMessage('Could not update saved state. Please try again.');
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['saved-listings'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => apiFetch<{ deleted: true }>(`/api/v1/listings/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
      void queryClient.invalidateQueries({ queryKey: ['my-listings'] });
      void navigate('/my-listings', { replace: true });
    },
    onError: (err) => {
      setConfirmDeleteOpen(false);
      setActionMessage(
        err instanceof ApiClientError ? err.message : 'Could not delete this listing.',
      );
    },
  });

  const authListing = listing && isAuthListing(listing) ? listing : null;
  const activePhoto = listing?.photos[selectedPhoto] ?? listing?.photos[0];

  return (
    <div className="flex min-h-[100svh] flex-col bg-notebook">
      <AppHeader />

      <main className="mx-auto w-full max-w-[1120px] flex-1 space-y-6 px-4 py-8 sm:px-6">
        <Link
          to="/books"
          className="inline-flex items-center gap-1.5 font-sans text-[0.9375rem] font-semibold text-ink hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to books
        </Link>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            <Skeleton className="aspect-[4/3] w-full md:col-span-5" />
            <div className="space-y-3 md:col-span-7">
              <Skeleton className="h-10 w-3/4" />
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-28 w-full" />
            </div>
          </div>
        ) : error ? (
          <ErrorState
            message={
              error instanceof ApiClientError && error.status === 404
                ? 'This book listing could not be found or has been removed.'
                : 'Could not load this listing right now.'
            }
            onRetry={() => void refetch()}
          />
        ) : listing ? (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12 md:items-start">
            {/* Photos */}
            <div className="space-y-3 md:col-span-5">
              <div className="sketch-box overflow-hidden border-[1.5px] border-graphite bg-surface-soft shadow-[var(--shadow-ink)]">
                {activePhoto ? (
                  <img
                    src={activePhoto.url}
                    alt={activePhoto.alt}
                    width={activePhoto.width || 640}
                    height={activePhoto.height || 480}
                    className="aspect-[4/3] w-full object-cover"
                  />
                ) : (
                  <div className="aspect-[4/3] w-full">
                    <TextbookCoverIllustration label={`Illustrated cover for ${listing.title}`} />
                  </div>
                )}
              </div>

              {listing.photos.length > 1 ? (
                <div className="flex flex-wrap gap-2">
                  {listing.photos.map((photo, idx) => (
                    <button
                      key={photo.uploadId}
                      type="button"
                      onClick={() => setSelectedPhoto(idx)}
                      aria-label={`View photo ${idx + 1}`}
                      className={`h-16 w-16 overflow-hidden rounded-[var(--radius-sm)] border-2 cursor-pointer ${
                        idx === selectedPhoto ? 'border-accent' : 'border-graphite/40'
                      }`}
                    >
                      <img
                        src={photo.url}
                        alt={photo.alt}
                        width={64}
                        height={64}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Details */}
            <div className="space-y-5 md:col-span-7">
              <Card variant="calm" className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <ListingStatusBadge status={listing.status} />
                  <Badge tone="neutral">{LISTING_TYPE_LABELS[listing.type]}</Badge>
                  <Badge tone="neutral">{LISTING_CONDITION_LABELS[listing.condition]}</Badge>
                  {listing.edition ? <Badge tone="mono">{listing.edition}</Badge> : null}
                </div>

                <div>
                  <h1 className="text-[2.25rem] leading-[1.15] text-ink">{listing.title}</h1>
                  <p className="mt-1 font-sans text-[1rem] font-semibold text-ink/85">
                    by {listing.author}
                  </p>
                </div>

                <div className="flex flex-wrap items-baseline gap-3 border-y border-graphite/20 py-3">
                  <span className="font-mono text-[1.5rem] font-semibold text-ink">
                    {formatInr(listing.askingPricePaise)}
                  </span>
                  <span className="font-mono text-[0.875rem] text-graphite line-through">
                    {formatInr(listing.originalPricePaise)}
                  </span>
                  <span className="font-sans text-[0.8125rem] text-graphite">original price</span>
                </div>

                <p className="font-sans text-[0.96875rem] leading-relaxed text-graphite">
                  {listing.description}
                </p>

                <dl className="grid grid-cols-1 gap-2 font-sans text-[0.875rem] sm:grid-cols-2">
                  <div>
                    <dt className="font-semibold text-ink">Subject</dt>
                    <dd className="text-graphite">{listing.subject}</dd>
                  </div>
                  {listing.isbn ? (
                    <div>
                      <dt className="font-semibold text-ink">ISBN</dt>
                      <dd className="font-mono text-graphite">{listing.isbn}</dd>
                    </div>
                  ) : null}
                  {listing.publicationYear ? (
                    <div>
                      <dt className="font-semibold text-ink">Publication year</dt>
                      <dd className="font-mono text-graphite">{listing.publicationYear}</dd>
                    </div>
                  ) : null}
                  {listing.exchangePreferences ? (
                    <div className="sm:col-span-2">
                      <dt className="font-semibold text-ink">Exchange preferences</dt>
                      <dd className="text-graphite">{listing.exchangePreferences}</dd>
                    </div>
                  ) : null}
                </dl>

                {actionMessage ? (
                  <HighlightNotice title="Notice" variant="warning">
                    {actionMessage}
                  </HighlightNotice>
                ) : null}

                {/* Owner or buyer actions */}
                {authListing && authListing.isOwner ? (
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <Link
                      to={`/books/${listing.id}/edit`}
                      className="sketch-btn inline-flex items-center justify-center border-[1.5px] border-graphite bg-paper px-4 py-2 font-display text-[1.0625rem] leading-none text-ink whitespace-nowrap shadow-[var(--shadow-ink-sm)] hover:bg-surface-soft"
                    >
                      Edit listing
                    </Link>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => setConfirmDeleteOpen(true)}
                      disabled={listing.status === 'reserved'}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      Delete
                    </Button>
                    {listing.status === 'reserved' ? (
                      <span className="font-sans text-[0.8125rem] text-graphite">
                        Cancel the accepted request before deleting.
                      </span>
                    ) : null}
                  </div>
                ) : authListing ? (
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <Button
                      variant="primary"
                      onClick={() =>
                        setActionMessage('Buy and exchange requests arrive in Phase 4.')
                      }
                    >
                      <Repeat2 className="h-4 w-4" aria-hidden="true" />
                      Send request
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => setActionMessage('In-app chat arrives in Phase 5.')}
                    >
                      <MessageSquare className="h-4 w-4" aria-hidden="true" />
                      Message seller
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => saveMutation.mutate(authListing.isSaved)}
                      disabled={saveMutation.isPending}
                    >
                      <Bookmark
                        className="h-4 w-4"
                        fill={authListing.isSaved ? 'currentColor' : 'none'}
                        aria-hidden="true"
                      />
                      {authListing.isSaved ? 'Saved' : 'Save'}
                    </Button>
                  </div>
                ) : null}
              </Card>

              {/* Fair price range status */}
              <HighlightNotice
                title="Fair price range"
                variant={listing.publicationYear ? 'info' : 'warning'}
              >
                {listing.publicationYear
                  ? 'AI-assisted fair price estimation arrives in Phase 6.'
                  : 'Add a publication year to calculate a fair price range estimate (Phase 6).'}
              </HighlightNotice>

              {/* Seller & Meetup area — strictly login-gated */}
              {authListing ? (
                <Card variant="calm" className="space-y-2">
                  <h2 className="text-[1.4rem] text-ink">Seller &amp; meetup</h2>
                  {authListing.seller ? (
                    <p className="font-sans text-[0.9375rem] text-graphite">
                      Listed by{' '}
                      <Link
                        to={`/users/${authListing.seller.id}`}
                        className="font-semibold text-ink underline"
                      >
                        {authListing.seller.name}
                      </Link>
                      {authListing.seller.campus ? ` · ${authListing.seller.campus}` : ''}
                    </p>
                  ) : null}
                  {authListing.meetupArea ? (
                    <p className="inline-flex items-center gap-1.5 font-sans text-[0.9375rem] text-graphite">
                      <MapPin className="h-4 w-4 shrink-0 text-ink" aria-hidden="true" />
                      Meetup area: {authListing.meetupArea}
                    </p>
                  ) : (
                    <p className="font-sans text-[0.875rem] text-graphite">
                      No campus meetup area specified yet.
                    </p>
                  )}
                </Card>
              ) : (
                <HighlightNotice title="Sign in to view seller details" variant="info">
                  Seller profile and campus meetup area are hidden while logged out.{' '}
                  <Link to="/login" className="font-semibold text-ink underline">
                    Sign in
                  </Link>{' '}
                  or{' '}
                  <Link to="/signup" className="font-semibold text-ink underline">
                    create a student account
                  </Link>
                  .
                </HighlightNotice>
              )}
            </div>
          </div>
        ) : null}
      </main>

      <Modal
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        title="Delete listing?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              {deleteMutation.isPending ? 'Deleting...' : 'Delete listing'}
            </Button>
          </>
        }
      >
        <p>This removes the listing from browse and search results.</p>
      </Modal>

      <SiteFooter />
    </div>
  );
}
