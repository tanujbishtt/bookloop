import { useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  CheckCircle2,
  RefreshCw,
  Search,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { formatInr } from '@bookloop/shared';
import {
  Badge,
  BookCardSkeleton,
  Button,
  Card,
  EmptyState,
  ErrorState,
  HighlightNotice,
  Input,
  Modal,
  Select,
  Textarea,
} from '../components/ui';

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

/** Inline SVG textbook cover placeholder (no external images, fixed aspect ratio). */
function TextbookCoverIllustration() {
  return (
    <div className="aspect-[4/3] w-full overflow-hidden rounded-[6px_10px_7px_9px/8px_6px_9px_7px] border-[1.5px] border-graphite/60 bg-surface-soft">
      <svg
        viewBox="0 0 320 240"
        width="320"
        height="240"
        className="h-full w-full"
        role="img"
        aria-label="Illustrated cover for Operating System Concepts"
      >
        <rect width="320" height="240" fill="#EAE4D6" />
        {/* Faint notebook lines inside cover photo frame */}
        <path
          d="M0 40H320M0 80H320M0 120H320M0 160H320M0 200H320"
          stroke="#0E2A5C"
          strokeOpacity="0.07"
          strokeWidth="1"
        />
        {/* Tilted sketched textbook */}
        <g transform="translate(88 26) rotate(-4 72 92)">
          <rect x="10" y="10" width="136" height="172" rx="6" fill="#0E2A5C" fillOpacity="0.16" />
          <rect
            x="4"
            y="4"
            width="136"
            height="172"
            rx="6"
            fill="#F4F1EA"
            stroke="#0E2A5C"
            strokeWidth="2.5"
          />
          {/* Spine stripe */}
          <path d="M22 4V176" stroke="#0E2A5C" strokeWidth="2" />
          <rect x="4" y="4" width="18" height="172" rx="4" fill="#0E2A5C" fillOpacity="0.12" />
          {/* Highlighter title band */}
          <path
            d="M36 42 Q78 37 124 44 L122 68 Q78 72 34 66 Z"
            fill="#FFFFA5"
            stroke="#333333"
            strokeWidth="1.2"
          />
          <path d="M40 54 H116" stroke="#0E2A5C" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M40 86 H112" stroke="#0E2A5C" strokeWidth="2" strokeLinecap="round" />
          <path d="M40 100 H96" stroke="#333333" strokeWidth="1.8" strokeLinecap="round" />
          {/* Small sketch diagram (OS layers) */}
          <rect
            x="42"
            y="120"
            width="74"
            height="14"
            rx="3"
            fill="#F4F1EA"
            stroke="#0E2A5C"
            strokeWidth="1.6"
          />
          <rect
            x="42"
            y="140"
            width="74"
            height="14"
            rx="3"
            fill="#EAE4D6"
            stroke="#0E2A5C"
            strokeWidth="1.6"
          />
          {/* Bookmark ribbon */}
          <path
            d="M112 4 V28 L104 22 L96 28 V4"
            fill="#D12828"
            stroke="#0E2A5C"
            strokeWidth="1.4"
          />
        </g>
        {/* Corner doodle stars */}
        <path
          d="M258 46l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"
          fill="none"
          stroke="#0E2A5C"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="52" cy="196" r="3" fill="none" stroke="#333333" strokeWidth="1.4" />
      </svg>
    </div>
  );
}

/** Decorative hand-drawn underline SVG (aria-hidden). */
function SketchUnderline() {
  return (
    <svg
      viewBox="0 0 220 14"
      className="mt-1 h-3 w-48 max-w-full text-accent"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2 9 C42 3, 88 12, 132 6 C164 2, 194 9, 218 5"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Subtle curved hand-drawn arrow pointing down-left toward the book card (desktop). */
function SketchArrow() {
  return (
    <svg viewBox="0 0 110 54" className="h-12 w-24 text-ink" fill="none" aria-hidden="true">
      <path
        d="M104 6 C72 2, 34 10, 14 44"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M10 30 L13 46 L28 40"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DesignPreviewPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('Introduction to Algorithms');
  const [condition, setCondition] = useState('good');

  return (
    <div className="min-h-[100svh] bg-notebook">
      {/* Subtle decorative coffee-ring stain SVG in top-right background */}
      <svg
        viewBox="0 0 180 180"
        className="pointer-events-none fixed right-2 top-16 z-0 hidden h-40 w-40 opacity-[0.07] lg:block"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="92" cy="88" r="62" stroke="#0E2A5C" strokeWidth="6" />
        <circle cx="88" cy="92" r="59" stroke="#333333" strokeWidth="2.5" strokeDasharray="34 14" />
        <circle cx="96" cy="84" r="65" stroke="#0E2A5C" strokeWidth="1.5" strokeDasharray="18 22" />
      </svg>

      <header className="sticky top-0 z-[var(--z-sticky-nav)] border-b-[1.5px] border-graphite/40 bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex shrink-0 items-center gap-2">
            <BookOpen className="h-6 w-6 shrink-0 text-accent" aria-hidden="true" />
            <span className="font-display text-[1.5rem] leading-none text-ink whitespace-nowrap">
              BookLoop
            </span>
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

      <main className="relative z-10 mx-auto max-w-[1280px] space-y-14 px-4 py-10 sm:px-6">
        {/* Intro */}
        <section className="animate-fade-up space-y-3">
          <Badge tone="neutral">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Phase 1 · Component preview
          </Badge>
          <div>
            <h1 className="text-[2.5rem] leading-[1.12] text-ink">Hand-Drawn Sketch-Note tokens</h1>
            <SketchUnderline />
          </div>
          <p className="max-w-[72ch] font-sans text-[1rem] text-graphite">
            Irregular borders, ink-blue offset shadows, and gentle card tilt on notebook paper.
            Forms stay straight and calm so entering details feels easy. Light mode only.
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
                ISBN 978-0-262-04630-5 · Price {formatInr(45000)} · status: available
              </p>
            </div>
          </Card>
        </section>

        {/* Buttons & Focus Rings */}
        <section className="space-y-4">
          <h2 className="text-[1.5rem] text-ink">Buttons &amp; focus rings</h2>
          <Card variant="sketch" className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              {/* Single solid red primary CTA */}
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
              <Button variant="ghost" disabled>
                Disabled
              </Button>
            </div>
            <p className="font-sans text-[0.875rem] text-graphite">
              Solid red is reserved for one main action per section and error states. Secondary
              actions like Sell a book, Cancel request, and Clear filters stay outlined. Tab through
              to check the 2px red focus ring with 2px offset.
            </p>
          </Card>
        </section>

        {/* Asymmetric Book Card + Notices */}
        <section className="space-y-4">
          <h2 className="text-[1.5rem] text-ink">Book card, badges &amp; notices</h2>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-12 md:items-start">
            <div className="md:col-span-6 lg:col-span-5">
              <div className="mb-1 hidden items-end justify-center gap-2 md:flex">
                <SketchArrow />
                <span className="pb-1 font-display text-[1.0625rem] text-ink">
                  Taped sample listing
                </span>
              </div>
              <Card taped tilt="left">
                <TextbookCoverIllustration />

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Badge tone="available">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Available
                  </Badge>
                  <Badge tone="neutral">
                    <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                    Sell or exchange
                  </Badge>
                  <Badge tone="mono">3rd ed.</Badge>
                </div>

                <h3 className="mt-3 text-[1.5rem] leading-snug text-ink">
                  Operating System Concepts
                </h3>
                <p className="font-sans text-[0.9375rem] font-semibold text-ink/85">
                  by Silberschatz, Galvin &amp; Gagne
                </p>

                <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 font-sans text-[0.875rem] text-graphite">
                  <div className="flex gap-1.5">
                    <dt className="font-semibold text-ink">Condition:</dt>
                    <dd>Good</dd>
                  </div>
                  <div className="flex gap-1.5">
                    <dt className="font-semibold text-ink">Type:</dt>
                    <dd>Sell or exchange</dd>
                  </div>
                </dl>

                <p className="mt-2 font-sans text-[0.9375rem] text-graphite">
                  Light pencil notes in chapters 2 and 4. Binding is intact with no torn pages.
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-graphite/25 pt-3">
                  <span className="font-mono text-[1rem] font-medium text-ink">
                    {formatInr(38000)}
                  </span>
                  <Button variant="ghost" size="sm">
                    View book
                  </Button>
                </div>
              </Card>
            </div>

            <div className="space-y-5 md:col-span-6 lg:col-span-7">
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

              {/* Small hand-drawn doodle note */}
              <div className="flex items-center gap-2 pl-1 font-display text-[1.0625rem] text-graphite">
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5 shrink-0 text-ink"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M4 20 L8 19 L19 8 L16 5 L5 16 Z M14 7 L17 10"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>
                  Yellow is for warnings and highlights only — general info stays neutral.
                </span>
              </div>
            </div>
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
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <BookCardSkeleton />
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
