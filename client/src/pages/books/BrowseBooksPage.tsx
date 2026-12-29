import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  BOOK_SUBJECTS,
  LISTING_CONDITIONS,
  LISTING_CONDITION_LABELS,
  LISTING_TYPES,
  LISTING_TYPE_LABELS,
  rupeesToPaise,
  type CursorPage,
  type PublicListingDTO,
} from '@bookloop/shared';
import { apiFetch } from '../../lib/api';
import { AppHeader } from '../../components/AppHeader';
import { SiteFooter } from '../../components/SiteFooter';
import { ListingCompactCard } from '../../components/ListingCard';
import {
  Button,
  Card,
  CompactBookCardSkeleton,
  EmptyState,
  ErrorState,
  Input,
  Select,
} from '../../components/ui';

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

export function BrowseBooksPage() {
  const [q, setQ] = useState('');
  const [subject, setSubject] = useState('');
  const [type, setType] = useState('');
  const [condition, setCondition] = useState('');
  const [maxRupees, setMaxRupees] = useState('');
  const [sort, setSort] = useState<'newest' | 'price_asc' | 'price_desc' | 'relevance'>('newest');

  const debouncedQ = useDebouncedValue(q.trim(), 300);

  const filterKey = { debouncedQ, subject, type, condition, maxRupees, sort };

  const query = useInfiniteQuery({
    queryKey: ['listings', filterKey],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams();
      params.set('limit', '12');
      params.set('sort', sort);
      if (debouncedQ) params.set('q', debouncedQ);
      if (subject) params.set('subject', subject);
      if (type) params.set('type', type);
      if (condition) params.set('condition', condition);
      if (maxRupees) {
        const parsed = Number(maxRupees);
        if (Number.isFinite(parsed) && parsed >= 0) {
          params.set('maxPricePaise', String(rupeesToPaise(parsed)));
        }
      }
      if (pageParam) params.set('cursor', pageParam);
      return apiFetch<CursorPage<PublicListingDTO>>(`/api/v1/listings?${params.toString()}`, {
        signal,
      });
    },
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? (lastPage.nextCursor ?? undefined) : undefined,
  });

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  function clearFilters() {
    setQ('');
    setSubject('');
    setType('');
    setCondition('');
    setMaxRupees('');
    setSort('newest');
  }

  return (
    <div className="flex min-h-[100svh] flex-col bg-notebook">
      <AppHeader />

      <main className="mx-auto w-full max-w-[1280px] flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[2.5rem] leading-[1.12] text-ink">Browse books</h1>
            <p className="font-sans text-[0.96875rem] text-graphite">
              Search textbooks by title, author, subject, or ISBN. Sign in to view seller details
              and campus meetup areas.
            </p>
          </div>
          <Link
            to="/sell"
            className="sketch-btn inline-flex items-center justify-center border-[1.5px] border-ink bg-accent px-4 py-2.5 font-display text-[1.0625rem] leading-none text-paper whitespace-nowrap shadow-[var(--shadow-ink-sm)] hover:bg-accent-hover hover:shadow-[var(--shadow-ink)]"
          >
            Sell a book
          </Link>
        </div>

        {/* Calm, straight filter panel */}
        <Card
          variant="calm"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1.3fr_1.1fr_1.1fr_0.8fr_1.1fr]"
        >
          <div className="sm:col-span-2 lg:col-span-1">
            <Input
              label="Search"
              placeholder="Title, author, subject, or ISBN"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)}>
            <option value="">All subjects</option>
            {BOOK_SUBJECTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          <Select label="Type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Any type</option>
            {LISTING_TYPES.map((t) => (
              <option key={t} value={t}>
                {LISTING_TYPE_LABELS[t]}
              </option>
            ))}
          </Select>
          <Select
            label="Condition"
            value={condition}
            onChange={(e) => setCondition(e.target.value)}
          >
            <option value="">Any condition</option>
            {LISTING_CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {LISTING_CONDITION_LABELS[c]}
              </option>
            ))}
          </Select>
          <Input
            label="Max ₹"
            type="number"
            min="0"
            placeholder="Any"
            value={maxRupees}
            onChange={(e) => setMaxRupees(e.target.value)}
          />
          <Select
            label="Sort"
            value={sort}
            onChange={(e) =>
              setSort(e.target.value as 'newest' | 'price_asc' | 'price_desc' | 'relevance')
            }
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price ↑</option>
            <option value="price_desc">Price ↓</option>
            <option value="relevance">Relevance</option>
          </Select>
        </Card>

        {query.isLoading ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <CompactBookCardSkeleton key={i} />
            ))}
          </div>
        ) : query.isError ? (
          <ErrorState
            message="Could not load listings right now. Check your connection and retry."
            onRetry={() => void query.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title="No books found"
            description="Try a shorter search term or clear your filters to see all available textbooks."
            actionLabel="Clear filters"
            onAction={clearFilters}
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
                <Button
                  variant="ghost"
                  disabled={query.isFetchingNextPage}
                  onClick={() => void query.fetchNextPage()}
                >
                  {query.isFetchingNextPage ? 'Loading...' : 'Load more'}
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
