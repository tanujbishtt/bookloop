import { ArrowLeftRight, CheckCircle2 } from 'lucide-react';
import { formatInr, LISTING_CONDITION_LABELS, type ListingCondition } from '@bookloop/shared';
import { Badge, Button, Card } from './ui';
import { TextbookCoverIllustration } from './SketchDoodles';

export interface SampleBookCardData {
  title: string;
  author: string;
  edition?: string | undefined;
  condition: ListingCondition;
  typeLabel: 'Sell only' | 'Exchange only' | 'Sell or exchange';
  pricePaise: number;
  notes?: string | undefined;
  accentBand?: string | undefined;
}

/**
 * Full-featured card (taped/highlighted listings).
 * Keeps type as a badge ONLY (no repeated Type line).
 */
export function FeaturedBookCard({
  book,
  onView,
}: {
  book: SampleBookCardData;
  onView?: (() => void) | undefined;
}) {
  return (
    <Card taped tilt="left">
      <div className="aspect-[4/3] w-full overflow-hidden rounded-[6px_10px_7px_9px/8px_6px_9px_7px] border-[1.5px] border-graphite/60 bg-surface-soft">
        <TextbookCoverIllustration
          label={`Illustrated cover for ${book.title}`}
          accentBand={book.accentBand}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Badge tone="available">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Available
        </Badge>
        <Badge tone="neutral">
          <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
          {book.typeLabel}
        </Badge>
        {book.edition ? <Badge tone="mono">{book.edition}</Badge> : null}
      </div>

      <h3 className="mt-3 text-[1.5rem] leading-snug text-ink">{book.title}</h3>
      <p className="font-sans text-[0.9375rem] font-semibold text-ink/85">by {book.author}</p>

      <p className="mt-2.5 font-sans text-[0.875rem] text-graphite">
        <span className="font-semibold text-ink">Condition:</span>{' '}
        {LISTING_CONDITION_LABELS[book.condition]}
      </p>

      {book.notes ? (
        <p className="mt-2 font-sans text-[0.9375rem] text-graphite">{book.notes}</p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-graphite/25 pt-3">
        <span className="font-mono text-[1rem] font-medium text-ink">
          {formatInr(book.pricePaise)}
        </span>
        <Button variant="ghost" size="sm" onClick={onView}>
          View book
        </Button>
      </div>
    </Card>
  );
}

/**
 * Compact horizontal card for search results so 3–4 books fit comfortably on a phone screen.
 */
export function CompactBookCard({
  book,
  onView,
}: {
  book: SampleBookCardData;
  onView?: (() => void) | undefined;
}) {
  return (
    <article className="sketch-box flex gap-3 border-[1.5px] border-graphite bg-paper p-3 shadow-[var(--shadow-ink-sm)] transition-[box-shadow,transform] duration-200 hover:-translate-y-px hover:shadow-[var(--shadow-ink)]">
      <div className="h-24 w-20 shrink-0 overflow-hidden rounded-[4px_7px_5px_6px/6px_4px_7px_5px] border border-graphite/55 bg-surface-soft">
        <TextbookCoverIllustration
          label={`Cover for ${book.title}`}
          compact
          accentBand={book.accentBand}
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="available" className="px-1.5 py-0 text-[0.75rem]">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Available
            </Badge>
            <Badge tone="neutral" className="px-1.5 py-0 text-[0.75rem]">
              {book.typeLabel}
            </Badge>
          </div>
          <h3 className="mt-1 truncate text-[1.1875rem] leading-tight text-ink">{book.title}</h3>
          <p className="truncate font-sans text-[0.8125rem] text-graphite">
            {book.author} · {LISTING_CONDITION_LABELS[book.condition]}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[0.9375rem] font-medium text-ink">
            {formatInr(book.pricePaise)}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={onView}
            className="px-2.5 py-1 text-[0.875rem]"
          >
            View
          </Button>
        </div>
      </div>
    </article>
  );
}
