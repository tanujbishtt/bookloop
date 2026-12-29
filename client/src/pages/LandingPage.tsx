import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  BookOpen,
  Calculator,
  ChevronDown,
  MessageSquare,
  Search,
  Tag,
} from 'lucide-react';
import { Badge, Button, Card, HighlightNotice, Modal } from '../components/ui';
import { BookStack } from '../components/BookStack';
import { CoffeeStain, GitHubIcon, SketchUnderline, StepArrow } from '../components/SketchDoodles';
import { SiteFooter } from '../components/SiteFooter';

const FAQ_ITEMS = [
  {
    q: 'Is BookLoop open for listings yet?',
    a: 'Not yet. This is Phase 1 (foundation and design). Accounts and email verification come in Phase 2, listings and search in Phase 3, requests in Phase 4, chat in Phase 5, and AI fair price guidance in Phase 6.',
  },
  {
    q: 'Does BookLoop handle payments or delivery?',
    a: 'No. v1 focuses on finding books, agreeing on a price or exchange, and coordinating campus handoffs. There are no payments, paid plans, or shipping features.',
  },
  {
    q: 'Who will be able to sign up?',
    a: 'BookLoop is launching for college students on a single campus. Registration will require a verified email from the allowed campus domain configured on the server.',
  },
  {
    q: 'How will the AI fair price range work?',
    a: 'A transparent formula using the original price, publication year, and condition produces the base range. An optional server-side condition check via Gemini reviews the description and photos. If the AI call fails, the formula range is shown instead. The seller always sets the final price.',
  },
  {
    q: 'What personal information is visible to others?',
    a: 'Logged-out visitors can browse book details only — seller profiles and campus meetup areas require login. Email addresses are never shown to other users, and phone numbers are not collected.',
  },
] as const;

export function LandingPage() {
  const [comingSoonFeature, setComingSoonFeature] = useState<string | null>(null);

  return (
    <div className="relative flex min-h-[100svh] flex-col overflow-x-clip bg-notebook">
      {/* Subtle decorative notebook coffee-ring stain (landing page ONLY) */}
      <CoffeeStain className="absolute right-[-36px] top-20 z-0 hidden h-48 w-48 lg:block" />
      <CoffeeStain className="absolute left-[-48px] bottom-[420px] z-0 hidden h-40 w-40 lg:block" />

      {/* Faint red notebook margin line on desktop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-10 z-0 hidden w-[2px] bg-accent/20 xl:block"
      />

      {/* Spiral binding rings along the left edge on wide desktop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-y-8 left-2 z-0 hidden flex-col justify-between xl:flex"
      >
        {Array.from({ length: 12 }).map((_, i) => (
          <div
            key={i}
            className="h-3.5 w-6 rounded-full border-[1.5px] border-graphite/35 bg-paper shadow-[1px_1px_0px_rgba(14,42,92,0.12)]"
          />
        ))}
      </div>

      {/* 1. Navbar */}
      <header className="sticky top-0 z-[var(--z-sticky-nav)] border-b-[1.5px] border-graphite/40 bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="flex shrink-0 items-center gap-2 text-ink">
            <BookOpen className="h-6 w-6 shrink-0 text-accent" aria-hidden="true" />
            <span className="font-display text-[1.6rem] leading-none whitespace-nowrap">
              BookLoop
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
            <a
              href="#features"
              className="font-sans text-[0.9375rem] font-semibold text-ink hover:text-accent hover:underline"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="font-sans text-[0.9375rem] font-semibold text-ink hover:text-accent hover:underline"
            >
              How it works
            </a>
            <a
              href="#faq"
              className="font-sans text-[0.9375rem] font-semibold text-ink hover:text-accent hover:underline"
            >
              FAQ
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/login"
              className="sketch-btn inline-flex items-center justify-center border-[1.5px] border-graphite bg-paper px-3.5 py-1.5 font-display text-[0.95rem] leading-none text-ink whitespace-nowrap shadow-[var(--shadow-ink-sm)] transition-[background-color,box-shadow,transform] duration-200 hover:bg-surface-soft hover:shadow-[var(--shadow-ink)] active:translate-x-[1px] active:translate-y-[1px]"
            >
              Sign in
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-[1280px] flex-1 px-4 sm:px-6">
        {/* 2. Hero: Asymmetric composition with CSS-drawn stack of books */}
        <section className="grid grid-cols-1 items-center gap-10 py-14 md:py-20 lg:grid-cols-12 lg:gap-12">
          <div className="animate-fade-up space-y-6 lg:col-span-7">
            <Badge tone="neutral">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              In development · Phase 1 foundation
            </Badge>

            <div>
              <h1 className="font-display text-[clamp(2.5rem,5vw,4rem)] leading-[1.08] text-ink">
                Pass textbooks on without the guesswork.
              </h1>
              <SketchUnderline className="mt-2 w-60" />
            </div>

            <p className="max-w-[60ch] font-sans text-[1.0625rem] leading-relaxed text-graphite">
              BookLoop is a second-hand textbook exchange built for college students. Buy, sell, or
              swap books from earlier semesters on campus — with a fair price range to guide both
              sides instead of scattered group chats.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                variant="primary"
                size="lg"
                onClick={() => setComingSoonFeature('Browse books and search')}
              >
                <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                Browse books
              </Button>
              <Button
                variant="ghost"
                size="lg"
                onClick={() => setComingSoonFeature('Selling and listing books')}
              >
                <Tag className="h-4 w-4 shrink-0" aria-hidden="true" />
                Sell a book
              </Button>
            </div>

            <p className="font-sans text-[0.875rem] text-graphite">
              Books, student accounts, and AI fair pricing are not live yet — coming soon as each
              phase ships.
            </p>
          </div>

          <div className="lg:col-span-5">
            <BookStack />
          </div>
        </section>

        {/* 3. Features: Asymmetric grid (NO 3 equal columns) */}
        <section id="features" className="scroll-mt-20 py-14 md:py-20">
          <div className="mb-10 max-w-[60ch] space-y-2">
            <h2 className="text-[2rem] leading-tight text-ink">What we are building</h2>
            <p className="font-sans text-[1rem] text-graphite">
              Each feature ships one tested phase at a time. Nothing below is faked or claimed as
              live before it is built.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-7 md:grid-cols-12">
            {/* Search — wider card */}
            <Card tilt="left" className="space-y-4 md:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-ink bg-surface-soft text-ink">
                  <Search className="h-5 w-5" aria-hidden="true" />
                </span>
                <Badge tone="mono">Coming soon · Phase 3</Badge>
              </div>
              <h3 className="text-[1.625rem] leading-snug text-ink">
                Find the right textbook fast
              </h3>
              <p className="font-sans text-[0.96875rem] text-graphite">
                Search by title, author, subject, or ISBN with typo tolerance, filters for condition
                and type, and sorting. Compact result cards fit several books on a phone screen.
              </p>
              <div className="rounded-[var(--radius-md)] border border-graphite/35 bg-[#fbf9f4] px-3 py-2 font-mono text-[0.8125rem] text-graphite">
                e.g. &quot;operating sytem&quot; · good · sell or exchange
              </div>
            </Card>

            {/* Sell or exchange + chat — taped taller card */}
            <Card taped tilt="right" className="space-y-4 md:col-span-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-ink bg-surface-soft text-ink">
                  <ArrowLeftRight className="h-5 w-5" aria-hidden="true" />
                </span>
                <Badge tone="mono">Coming soon · Phases 4–5</Badge>
              </div>
              <h3 className="text-[1.625rem] leading-snug text-ink">
                Sell, exchange, and chat in one place
              </h3>
              <p className="font-sans text-[0.96875rem] text-graphite">
                Message the seller directly before sending a request (one conversation per buyer per
                listing). Accepting a request reserves the book atomically so two buyers cannot both
                win it.
              </p>
              <div className="inline-flex items-center gap-2 font-sans text-[0.875rem] font-semibold text-ink">
                <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
                No phone numbers or emails exposed
              </div>
            </Card>

            {/* AI fair price — asymmetric wide offset card */}
            <Card className="space-y-4 md:col-span-10 md:col-start-2 lg:col-span-9 lg:col-start-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-ink bg-highlighter text-ink">
                  <Calculator className="h-5 w-5" aria-hidden="true" />
                </span>
                <Badge tone="mono">Coming soon · Phase 6</Badge>
              </div>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-center">
                <div className="space-y-2 md:col-span-7">
                  <h3 className="text-[1.625rem] leading-snug text-ink">
                    Fair price range guidance
                  </h3>
                  <p className="font-sans text-[0.96875rem] text-graphite">
                    A documented formula uses the original price, publication year, and condition to
                    calculate a base range in INR. Gemini API is planned strictly to double-check
                    condition from description and photos — if it is unavailable, the formula range
                    still shows. You always decide the asking price.
                  </p>
                </div>
                <div className="sketch-notice border-[1.5px] border-graphite bg-highlighter p-4 text-ink md:col-span-5">
                  <p className="font-sans text-[0.8125rem] font-bold">Planned estimate example</p>
                  <p className="mt-1 font-mono text-[0.875rem]">Formula: price × age × condition</p>
                  <p className="mt-1 font-sans text-[0.8125rem]">
                    Publication year is optional on a listing, required only when requesting an
                    estimate.
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* 4. How it works: 3 hand-drawn steps */}
        <section id="how-it-works" className="scroll-mt-20 py-14 md:py-20">
          <div className="mb-10 max-w-[56ch] space-y-2">
            <h2 className="text-[2rem] leading-tight text-ink">How it works</h2>
            <p className="font-sans text-[1rem] text-graphite">
              Planned flow once Phases 2 through 5 launch.
            </p>
          </div>

          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-4">
            <Card className="flex-1 space-y-3" tilt="left">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-ink bg-paper font-display text-[1.5rem] leading-none text-ink shadow-[var(--shadow-ink-sm)]">
                  1
                </span>
                <Badge tone="mono">Phase 2</Badge>
              </div>
              <h3 className="text-[1.4rem] text-ink">Verify your college email</h3>
              <p className="font-sans text-[0.9375rem] text-graphite">
                Single-campus access at launch keeps listings relevant and local to students on your
                campus.
              </p>
            </Card>

            <StepArrow className="hidden shrink-0 lg:block" />

            <Card className="flex-1 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-ink bg-paper font-display text-[1.5rem] leading-none text-ink shadow-[var(--shadow-ink-sm)]">
                  2
                </span>
                <Badge tone="mono">Phase 3</Badge>
              </div>
              <h3 className="text-[1.4rem] text-ink">List or search books</h3>
              <p className="font-sans text-[0.9375rem] text-graphite">
                Add photos (EXIF location stripped), edition, condition, and an optional campus
                meetup area.
              </p>
            </Card>

            <StepArrow className="hidden shrink-0 lg:block" />

            <Card className="flex-1 space-y-3" tilt="right">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-ink bg-paper font-display text-[1.5rem] leading-none text-ink shadow-[var(--shadow-ink-sm)]">
                  3
                </span>
                <Badge tone="mono">Phases 4–5</Badge>
              </div>
              <h3 className="text-[1.4rem] text-ink">Chat, request &amp; meet</h3>
              <p className="font-sans text-[0.9375rem] text-graphite">
                Ask questions in chat, send a buy or book-swap request, and hand off directly on
                campus.
              </p>
            </Card>
          </div>
        </section>

        {/* 5. FAQ */}
        <section id="faq" className="scroll-mt-20 py-14 md:py-20">
          <div className="mx-auto max-w-[780px] space-y-6">
            <h2 className="text-[2rem] leading-tight text-ink">Frequently asked questions</h2>
            <div className="space-y-3">
              {FAQ_ITEMS.map((item) => (
                <details
                  key={item.q}
                  className="sketch-box group border-[1.5px] border-graphite bg-paper px-5 py-4 shadow-[var(--shadow-ink-sm)]"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-display text-[1.25rem] leading-snug text-ink [&::-webkit-details-marker]:hidden">
                    <span>{item.q}</span>
                    <ChevronDown
                      className="h-5 w-5 shrink-0 text-ink transition-transform duration-200 group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="mt-3 border-t border-graphite/20 pt-3 font-sans text-[0.9375rem] leading-relaxed text-graphite">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 6. Final CTA */}
        <section className="py-12 pb-20">
          <Card taped className="mx-auto max-w-[760px] space-y-4 text-center">
            <h2 className="text-[2rem] leading-tight text-ink">Follow the build</h2>
            <p className="mx-auto max-w-[56ch] font-sans text-[1rem] text-graphite">
              BookLoop is being built phase by phase in public. Check the component preview or
              follow progress in the GitHub repository while accounts and listings are prepared.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <a
                href="https://github.com/tanujbishtt/bookloop"
                target="_blank"
                rel="noreferrer"
                className="sketch-btn inline-flex items-center justify-center gap-2 border-[1.5px] border-ink bg-accent px-5 py-3 font-display text-[1.125rem] leading-none text-paper whitespace-nowrap shadow-[var(--shadow-ink-sm)] transition-[background-color,box-shadow,transform] duration-200 hover:bg-accent-hover hover:shadow-[var(--shadow-ink)] active:translate-x-[1px] active:translate-y-[1px]"
              >
                <GitHubIcon className="h-4 w-4 shrink-0" />
                View on GitHub
              </a>
              <Link
                to="/design-preview"
                className="sketch-btn inline-flex items-center justify-center gap-2 border-[1.5px] border-graphite bg-paper px-5 py-3 font-display text-[1.125rem] leading-none text-ink whitespace-nowrap shadow-[var(--shadow-ink-sm)] transition-[background-color,box-shadow,transform] duration-200 hover:bg-surface-soft hover:shadow-[var(--shadow-ink)] active:translate-x-[1px] active:translate-y-[1px]"
              >
                Design preview
              </Link>
            </div>
          </Card>
        </section>
      </main>

      {/* 7. Footer */}
      <SiteFooter />

      {/* Honest Coming Soon modal (never pretends auth/listings work yet) */}
      <Modal
        open={comingSoonFeature !== null}
        onClose={() => setComingSoonFeature(null)}
        title="Coming soon"
        footer={
          <Button variant="ghost" onClick={() => setComingSoonFeature(null)}>
            Close
          </Button>
        }
      >
        <div className="space-y-3">
          <p>
            <strong>{comingSoonFeature}</strong> is not built yet. BookLoop is currently in Phase 1
            (foundation and design).
          </p>
          <HighlightNotice title="Planned rollout" variant="info">
            Accounts and email verification arrive in Phase 2, listings and search in Phase 3,
            requests in Phase 4, chat in Phase 5, and AI fair price guidance in Phase 6.
          </HighlightNotice>
        </div>
      </Modal>
    </div>
  );
}
