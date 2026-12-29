import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import {
  formatInr,
  LISTING_CONDITION_LABELS,
  LISTING_TYPE_LABELS,
  type PublicListingDTO,
} from '@bookloop/shared';
import { Badge } from './ui';
import { TextbookCoverIllustration } from './SketchDoodles';

export function ListingStatusBadge({ status }: { status: PublicListingDTO['status'] }) {
  if (status === 'available') {
    return (
      <Badge tone="available" className="px-1.5 py-0 text-[0.75rem]">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Available
      </Badge>
    );
  }
  if (status === 'reserved') {
    return (
      <Badge tone="reserved" className="px-1.5 py-0 text-[0.75rem]">
        Reserved
      </Badge>
    );
  }
  return (
    <Badge tone="neutral" className="px-1.5 py-0 text-[0.75rem] capitalize">
      {status}
    </Badge>
  );
}

/**
 * Compact search-result listing card (real API data).
 * Uses WebP photo with explicit width/height and lazy loading, or inline SVG fallback.
 */
export function ListingCompactCard({ listing }: { listing: PublicListingDTO }) {
  const photo = listing.photos[0];

  return (
    <Link
      to={`/books/${listing.id}`}
      className="sketch-box flex gap-3 border-[1.5px] border-graphite bg-paper p-3 shadow-[var(--shadow-ink-sm)] transition-[box-shadow,transform] duration-200 hover:-translate-y-px hover:shadow-[var(--shadow-ink)]"
    >
      <div className="h-24 w-20 shrink-0 overflow-hidden rounded-[4px_7px_5px_6px/6px_4px_7px_5px] border border-graphite/55 bg-surface-soft">
        {photo ? (
          <img
            src={photo.url}
            alt={photo.alt}
            width={photo.width || 80}
            height={photo.height || 96}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <TextbookCoverIllustration label={`Cover for ${listing.title}`} compact />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <ListingStatusBadge status={listing.status} />
            <Badge tone="neutral" className="px-1.5 py-0 text-[0.75rem]">
              {LISTING_TYPE_LABELS[listing.type]}
            </Badge>
          </div>
          <h3 className="mt-1 truncate text-[1.1875rem] leading-tight text-ink">{listing.title}</h3>
          <p className="truncate font-sans text-[0.8125rem] text-graphite">
            {listing.author} · {LISTING_CONDITION_LABELS[listing.condition]}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[0.9375rem] font-medium text-ink">
            {formatInr(listing.askingPricePaise)}
          </span>
          <span className="font-sans text-[0.8125rem] font-semibold text-ink underline">View</span>
        </div>
      </div>
    </Link>
  );
}
