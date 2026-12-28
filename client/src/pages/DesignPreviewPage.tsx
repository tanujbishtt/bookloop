import { useState } from 'react';
import { BookOpen, RefreshCw, Search, ShieldCheck, Tag } from 'lucide-react';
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
    name: 'Paper (Background)',
    hex: '#F4F1EA',
    bg: 'bg-paper',
    text: 'text-ink',
    note: 'Primary surface',
  },
  {
    name: 'Navy Ink (Text)',
    hex: '#0E2A5C',
    bg: 'bg-ink',
    text: 'text-paper',
    note: '12.37:1 on paper',
  },
  {
    name: 'Red Accent (CTA)',
    hex: '#D12828',
    bg: 'bg-accent',
    text: 'text-paper',
    note: '4.6:1 on paper',
  },
  {
    name: 'Graphite Grey',
    hex: '#333333',
    bg: 'bg-graphite',
    text: 'text-paper',
    note: '11.2:1 on paper',
  },
  {
    name: 'Highlighter Yellow',
    hex: '#FFFFA5',
    bg: 'bg-highlighter',
    text: 'text-ink',
    note: 'Dark border + text',
  },
] as const;

export function DesignPreviewPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('Introduction to Algorithms');
  const [condition, setCondition] = useState('good');

  return (
    <div className="min-h-[100svh] bg-notebook">
      <header className="sticky top-0 z-[var(--z-sticky-nav)] border-b border-graphite/25 bg-paper/95 backdrop-blur-sm">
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

      <main className="mx-auto max-w-[1280px] space-y-12 px-4 py-10 sm:px-6">
        {/* Intro */}
        <section className="animate-fade-up space-y-3">
          <Badge tone="reserved">Phase 1 · Component preview</Badge>
          <h1 className="text-[2.5rem] leading-[1.15] text-ink">Hand-Drawn Sketch-Note tokens</h1>
          <p className="max-w-[72ch] font-sans text-[1rem] text-graphite">
            Review palette contrast, typography roles, buttons, forms, notices, and states across
            360px, 768px, and 1440px before the landing page is built. Light mode only.
          </p>
        </section>

        {/* Colors */}
        <section className="space-y-4">
          <h2 className="text-[1.5rem] text-ink">Color palette</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {SWATCHES.map((swatch) => (
              <div
                key={swatch.hex}
                className="overflow-hidden rounded-[var(--radius-md)] border border-graphite/50 bg-paper shadow-[var(--shadow-paper)]"
              >
                <div
                  className={`${swatch.bg} ${swatch.text} flex h-20 items-end border-b border-graphite/30 p-3`}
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
          <Card className="space-y-5">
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
            <div className="border-t border-graphite/20 pt-4">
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
            <div className="border-t border-graphite/20 pt-4">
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
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary">
                <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                Browse books
              </Button>
              <Button variant="ghost">
                <Tag className="h-4 w-4 shrink-0" aria-hidden="true" />
                Sell a book
              </Button>
              <Button variant="danger">Cancel request</Button>
              <Button variant="primary" disabled>
                Disabled
              </Button>
            </div>
            <p className="font-sans text-[0.875rem] text-graphite">
              Tab through the buttons above to confirm the 2px red focus ring with 2px offset.
              Labels stay on a single line even at 360px.
            </p>
          </Card>
        </section>

        {/* Asymmetric Cards + Badges + Highlighter */}
        <section className="space-y-4">
          <h2 className="text-[1.5rem] text-ink">Cards, badges &amp; highlighter notices</h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            <Card taped className="md:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="available">Available</Badge>
                <Badge tone="reserved">Reserved</Badge>
                <Badge tone="neutral">Sell or exchange</Badge>
                <Badge tone="mono">3rd ed.</Badge>
              </div>
              <h3 className="mt-3 text-[1.5rem] text-ink">Operating System Concepts</h3>
              <p className="mt-1 font-sans text-[0.9375rem] text-graphite">
                Light pencil notes in chapters 2 and 4. Binding is intact with no torn pages.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-graphite/20 pt-3">
                <span className="font-mono text-[1rem] font-medium text-ink">
                  {formatInr(38000)}
                </span>
                <Button variant="ghost" size="sm">
                  View book
                </Button>
              </div>
            </Card>

            <div className="space-y-4 md:col-span-5">
              <HighlightNotice title="Reserved — expires today" variant="warning">
                Price and listing type are locked while a request is accepted. Cancel the accepted
                request to edit.
              </HighlightNotice>
              <HighlightNotice title="Student privacy" variant="info">
                Seller profile and campus meetup area are hidden until you sign in. Phone numbers
                and emails are never shown.
              </HighlightNotice>
            </div>
          </div>
        </section>

        {/* Forms */}
        <section className="space-y-4">
          <h2 className="text-[1.5rem] text-ink">Form controls</h2>
          <Card className="grid grid-cols-1 gap-5 md:grid-cols-2">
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

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-graphite/25 pt-6 font-sans text-[0.875rem] text-graphite">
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
