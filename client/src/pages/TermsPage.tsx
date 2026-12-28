import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { Badge, Card, HighlightNotice } from '../components/ui';
import { SiteFooter } from '../components/SiteFooter';

export function TermsPage() {
  return (
    <div className="flex min-h-[100svh] flex-col bg-notebook">
      <header className="sticky top-0 z-[var(--z-sticky-nav)] border-b-[1.5px] border-graphite/40 bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2 text-ink">
            <BookOpen className="h-6 w-6 text-accent" aria-hidden="true" />
            <span className="font-display text-[1.5rem] leading-none">BookLoop</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 font-sans text-[0.9375rem] font-semibold text-ink hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back home
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[820px] flex-1 space-y-6 px-4 py-10 sm:px-6">
        <div className="space-y-3">
          <Badge tone="reserved">Draft for review</Badge>
          <h1 className="text-[2.5rem] leading-tight text-ink">Terms of Use</h1>
          <p className="font-mono text-[0.8125rem] text-graphite">
            Draft prepared during Phase 1 · Last updated 28 December 2026
          </p>
        </div>

        <HighlightNotice title="Draft notice" variant="warning">
          These terms are a draft for review before launch. Book listings, accounts, chat, and AI
          price estimates are not live yet.
        </HighlightNotice>

        <Card variant="calm" className="space-y-6 font-sans text-[0.96875rem] text-graphite">
          <section className="space-y-2">
            <h2 className="text-[1.5rem] text-ink">1. Eligibility</h2>
            <p>
              BookLoop is designed for college students on a single campus at launch. When accounts
              open, registration will require a verified email from the campus domain configured for
              the deployment.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[1.5rem] text-ink">2. No payments or delivery in v1</h2>
            <p>
              BookLoop helps students discover books, agree on prices or exchanges, and coordinate
              in-person handoffs. It does <strong>not</strong> process payments, hold funds, or
              provide shipping or delivery. Any handoff happens directly between students.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[1.5rem] text-ink">3. Listings, requests &amp; reserved state</h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                Only list books you genuinely own and are allowed to sell or exchange. Describe
                their condition honestly.
              </li>
              <li>
                When a seller accepts a request, the listing is reserved (along with the offered
                book for in-app exchanges). Price, listing type, and direct deletion are locked
                until the accepted request is cancelled.
              </li>
              <li>
                AI-assisted fair price ranges are guidance only. The seller always sets the final
                asking price.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-[1.5rem] text-ink">4. Conduct, blocking &amp; moderation</h2>
            <p>
              Do not post spam, fraudulent listings, abusive messages, or other people&apos;s
              personal contact details. Users will be able to block and report accounts, listings,
              or messages. Moderators may remove listings or ban accounts that violate these rules,
              which revokes active sessions and cancels open requests.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[1.5rem] text-ink">5. Planned external services</h2>
            <p>
              Upcoming features rely on planned integrations including <strong>Brevo</strong>{' '}
              (emails), <strong>Cloudinary</strong> (listing and avatar photos), and the{' '}
              <strong>Gemini API</strong> (optional condition assessment for fair price estimates).
              Availability may vary during development.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[1.5rem] text-ink">6. Contact</h2>
            <p>
              For feedback or questions on these draft terms, email{' '}
              <a href="mailto:tanujb522@gmail.com" className="font-semibold text-ink underline">
                tanujb522@gmail.com
              </a>
              .
            </p>
          </section>
        </Card>
      </main>

      <SiteFooter />
    </div>
  );
}
