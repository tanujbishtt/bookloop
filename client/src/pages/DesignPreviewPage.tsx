import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2, RefreshCw, Search, ShieldCheck, Tag } from 'lucide-react';
import {
  Badge,
  BookCardSkeleton,
  Button,
  Card,
  CompactBookCardSkeleton,
  EmptyState,
  ErrorState,
  HighlightNotice,
  Input,
  Modal,
  Select,
  Textarea,
} from '../components/ui';
import { CompactBookCard, FeaturedBookCard, type SampleBookCardData } from '../components/BookCard';
import { SketchArrow, SketchUnderline } from '../components/SketchDoodles';

const SWATCHES = [
  {
    name: 'Paper',
    hex: '#F4F1EA',
    bg: 'bg-paper',
    text: 'text-ink',
    note: 'Background surface',
    tilt: 'sketch-tilt-left',
  },
  {
    name: 'Navy Ink',
    hex: '#0E2A5C',
    bg: 'bg-ink',
    text: 'text-paper',
    note: '12.37:1 on paper',
    tilt: 'sketch-tilt-right',
  },
  {
    name: 'Red Accent',
    hex: '#D12828',
    bg: 'bg-accent',
    text: 'text-paper',
    note: '1 main CTA & errors',
    tilt: 'sketch-tilt-left',
  },
  {
    name: 'Graphite Grey',
    hex: '#333333',
    bg: 'bg-graphite',
    text: 'text-paper',
    note: '11.2:1 on paper',
    tilt: 'sketch-tilt-right',
  },
  {
    name: 'Highlighter Yellow',
    hex: '#FFFFA5',
    bg: 'bg-highlighter',
    text: 'text-ink',
    note: 'Warnings & highlights',
    tilt: 'sketch-tilt-left',
  },
] as const;

const FEATURED_BOOK: SampleBookCardData = {
  title: 'Operating System Concepts',
  author: 'Silberschatz, Galvin & Gagne',
  edition: '3rd ed.',
  condition: 'good',
  typeLabel: 'Sell or exchange',
  pricePaise: 38000,
  notes: 'Light pencil notes in chapters 2 and 4. Binding is intact with no torn pages.',
};

const COMPACT_BOOKS: SampleBookCardData[] = [
  {
    title: 'Database System Concepts',
    author: 'Korth & Sudarshan',
    condition: 'like_new',
    typeLabel: 'Sell only',
    pricePaise: 42000,
    accentBand: '#EAE4D6',
  },
  {
    title: 'Computer Networks',
    author: 'Andrew S. Tanenbaum',
    condition: 'good',
    typeLabel: 'Exchange only',
    pricePaise: 30000,
    accentBand: '#FFFFA5',
  },
  {
    title: 'Discrete Mathematics',
    author: 'Kenneth H. Rosen',
    condition: 'fair',
    typeLabel: 'Sell or exchange',
    pricePaise: 24000,
    accentBand: '#EAE4D6',
  },
];

export function DesignPreviewPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('Introduction to Algorithms');
  const [condition, setCondition] = useState('good');

  return (
    <div className="min-h-[100svh] bg-notebook">
      <header className="sticky top-0 z-[var(--z-sticky-nav)] border-b-[1.5px] border-graphite/40 bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex shrink-0 items-center gap-2">
            <Link to="/" className="flex items-center gap-2">
              <BookOpen className="h-6 w-6 shrink-0 text-accent" aria-hidden="true" />
              <span className="font-display text-[1.5rem] leading-none text-ink whitespace-nowrap">
                BookLoop
              </span>
            </Link>
            <span className="hidden sm:inline-flex">
              <Badge tone="mono">design-preview</Badge>
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setModalOpen(true)}>
              Open dialog
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] space-y-14 px-4 py-10 sm:px-6">
        {/* Intro */}
        <section className="animate-fade-up space-y-3">
          <Badge tone="neutral">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Phase 1 · Component preview
          </Badge>
          <div>
            <h1 className="text-[2.5rem] leading-[1.12] text-ink">Hand-Drawn Sketch-Note tokens</h1>
            <SketchUnderline className="mt-1" />
          </div>
          <p className="max-w-[72ch] font-sans text-[1rem] text-graphite">
            Irregular borders, ink-blue offset shadows, and gentle card tilt on notebook paper.
            Forms stay straight and calm. Coffee stains live on the landing page only. Light mode
            only.
          </p>
        </section>

        {/* Colors */}
        <section className="space-y-4">
          <h2 className="text-[1.5rem] text-ink">Color palette</h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {SWATCHES.map((swatch, index) => (
              <div
                key={swatch.hex}
                className={[
                  index % 2 === 0 ? 'sketch-box' : 'sketch-box-alt',
                  swatch.tilt,
                  'overflow-hidden border-[1.5px] border-graphite bg-paper shadow-[var(--shadow-ink)]',
                ].join(' ')}
              >
                <div
                  className={`${swatch.bg} ${swatch.text} flex h-20 items-end border-b-[1.5px] border-graphite/50 p-3`}
                >
                  <span className="font-mono text-[0.75rem]">{swatch.hex}</span>
                </div>
                <div className="p-3">
                  <p className="font-sans text-[0.875rem] font-bold text-ink">{swatch.name}</p>
                  <p className="font-sans text-[0.8125rem] text-graphite">{swatch.note}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Typography */}
        <section className="space-y-4">
          <h2 className="text-[1.5rem] text-ink">Typography (self-hosted @fontsource)</h2>
          <Card variant="sketch" className="space-y-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="mono">Patrick Hand · 400</Badge>
                <span className="font-sans text-[0.8125rem] text-graphite">
                  Headings, buttons &amp; landing page
                </span>
              </div>
              <p className="mt-2 font-display text-[clamp(2rem,4vw,3rem)] leading-[1.1] text-ink">
                Pass your textbooks on to the next semester.
              </p>
              <p className="mt-1 font-display text-[1.5rem] text-ink">
                Section heading (H2 · 1.5rem)
              </p>
            </div>
            <div className="border-t border-graphite/25 pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="mono">Nunito · 400–700</Badge>
                <span className="font-sans text-[0.8125rem] text-graphite">
                  Forms, chat, admin &amp; small text
                </span>
              </div>
              <p className="mt-2 max-w-[72ch] font-sans text-[1rem] text-graphite">
                Students read descriptions, filter listings, negotiate handoffs in chat, and review
                reports in Nunito so dense screens stay easy to scan.
              </p>
            </div>
            <div className="border-t border-graphite/25 pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="mono">JetBrains Mono · 400–500</Badge>
                <span className="font-sans text-[0.8125rem] text-graphite">
                  ISBNs &amp; metadata
                </span>
              </div>
              <p className="mt-2 font-mono text-[0.875rem] text-graphite break-words">
                ISBN 978-0-262-04630-5 · Price ₹450 · status: available
              </p>
            </div>
          </Card>
        </section>

        {/* Buttons & Focus Rings */}
        <section className="space-y-4">
          <h2 className="text-[1.5rem] text-ink">Buttons &amp; focus rings</h2>
          <Card variant="sketch" className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary">
                <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                Browse books
              </Button>
              <Button variant="ghost">
                <Tag className="h-4 w-4 shrink-0" aria-hidden="true" />
                Sell a book
              </Button>
              <Button variant="ghost">Cancel request</Button>
              <Button variant="ghost">Clear filters</Button>
              <Button variant="primary" disabled>
                Disabled
              </Button>
            </div>
            <p className="font-sans text-[0.875rem] text-graphite">
              Solid red is reserved for one main action per section and error states. Disabled
              buttons use calm neutral grey, never faded red.
            </p>
          </Card>
        </section>

        {/* Featured Book Card + Notices */}
        <section className="space-y-4">
          <h2 className="text-[1.5rem] text-ink">Featured book card, badges &amp; notices</h2>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-12 md:items-start">
            <div className="md:col-span-6 lg:col-span-5">
              <div className="mb-1 hidden items-end justify-center gap-2 md:flex">
                <SketchArrow />
                <span className="pb-1 font-display text-[1.0625rem] text-ink">
                  Taped sample listing
                </span>
              </div>
              <FeaturedBookCard book={FEATURED_BOOK} onView={() => undefined} />
            </div>

            <div className="space-y-5 md:col-span-6 lg:col-span-7 md:pt-12">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="available">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Available
                </Badge>
                <Badge tone="reserved">Reserved</Badge>
                <Badge tone="neutral">Sold</Badge>
                <Badge tone="neutral">Exchanged</Badge>
              </div>

              <HighlightNotice title="Listing locked while reserved" variant="warning">
                Price and listing type cannot be changed while a request is accepted. Cancel the
                accepted request first to edit this listing.
              </HighlightNotice>

              <HighlightNotice title="Student privacy" variant="info">
                Seller profile and campus meetup area are shown only after you sign in. Phone
                numbers and email addresses are never exposed.
              </HighlightNotice>
            </div>
          </div>
        </section>

        {/* Compact cards for search results */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[1.5rem] text-ink">Compact cards (search results)</h2>
            <span className="font-sans text-[0.875rem] text-graphite">
              Fits 3–4 books per phone screen.
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {COMPACT_BOOKS.map((book) => (
              <CompactBookCard key={book.title} book={book} onView={() => undefined} />
            ))}
          </div>
        </section>

        {/* Forms: intentionally straight and calm */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[1.5rem] text-ink">Form controls</h2>
            <span className="font-sans text-[0.875rem] text-graphite">
              Straight borders, no tilt — calm for input.
            </span>
          </div>
          <Card variant="calm" className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <Input
              label="Book title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              hint="Use the title printed on the front cover."
            />
            <Select
              label="Condition"
              value={condition}
              onChange={(event) => setCondition(event.target.value)}
            >
              <option value="new">New</option>
              <option value="like_new">Like New</option>
              <option value="good">Good</option>
              <option value="fair">Fair</option>
              <option value="worn">Worn</option>
            </Select>
            <Input
              label="Publication year"
              placeholder="e.g. 2022"
              error="Required to calculate a fair price range estimate."
            />
            <Textarea
              label="Condition notes"
              placeholder="Mention highlighting, creases, or missing pages."
              rows={2}
            />
          </Card>
        </section>

        {/* Skeletons, Empty, Error */}
        <section className="space-y-4">
          <h2 className="text-[1.5rem] text-ink">Loading, empty &amp; error states</h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-3">
              <CompactBookCardSkeleton />
              <CompactBookCardSkeleton />
              <BookCardSkeleton />
            </div>
            <div className="space-y-5">
              <EmptyState
                title="No matching books"
                description="Try fewer filters or check back after exams when more textbooks are listed."
                actionLabel="Clear filters"
                onAction={() => undefined}
              />
              <ErrorState
                message="We could not reach the server. Check your connection and try again."
                onRetry={() => undefined}
              />
            </div>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t-[1.5px] border-graphite/30 pt-6 font-sans text-[0.875rem] text-graphite">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-ink" aria-hidden="true" />
            All states use words and icons, never color alone.
          </span>
          <span className="inline-flex items-center gap-1.5">
            <RefreshCw className="h-4 w-4 text-ink" aria-hidden="true" />
            No emojis · No spinners · No dark mode
          </span>
        </footer>
      </main>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Dialog preview"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Close
            </Button>
            <Button onClick={() => setModalOpen(false)}>Confirm</Button>
          </>
        }
      >
        <p>
          Dialogs sit at z-index 300, focus the close button when opened, and close on Escape or
          backdrop click.
        </p>
      </Modal>
    </div>
  );
}
