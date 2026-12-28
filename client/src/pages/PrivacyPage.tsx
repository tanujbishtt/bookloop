import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { Badge, Card, HighlightNotice } from '../components/ui';
import { SiteFooter } from '../components/SiteFooter';

export function PrivacyPage() {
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
          <h1 className="text-[2.5rem] leading-tight text-ink">Privacy Policy</h1>
          <p className="font-mono text-[0.8125rem] text-graphite">
            Draft prepared during Phase 1 · Last updated 28 December 2026
          </p>
        </div>

        <HighlightNotice title="Draft notice" variant="warning">
          This policy is a working draft for review before launch. Accounts, listings, email, photo
          uploads, chat, and AI price checks are not active yet.
        </HighlightNotice>

        <Card variant="calm" className="space-y-6 font-sans text-[0.96875rem] text-graphite">
          <section className="space-y-2">
            <h2 className="text-[1.5rem] text-ink">1. What BookLoop currently does</h2>
            <p>
              At Phase 1, BookLoop only serves this static landing page, the component preview, and
              these draft legal pages. No user accounts, forms, analytics trackers, or advertising
              cookies are active yet.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[1.5rem] text-ink">2. Data planned for v1</h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Account info:</strong> Name, college email address (for sign-up verification
                and account recovery), hashed password (Argon2id), and optional campus or short bio.
                Phone numbers are not collected.
              </li>
              <li>
                <strong>Listings &amp; requests:</strong> Book metadata, condition notes, asking
                price in INR, optional campus meetup area, photos you upload, and buy or exchange
                requests.
              </li>
              <li>
                <strong>Chat &amp; safety records:</strong> Messages inside listing conversations,
                user blocks, moderation reports, and audit logs for administrative actions.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-[1.5rem] text-ink">3. What other people can see</h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                Logged-out visitors can browse book details (title, author, condition, photos, and
                price), but cannot view seller profiles or the campus meetup area.
              </li>
              <li>
                Signed-in students can view a seller&apos;s public profile (name, optional campus,
                bio, and avatar) and meetup area.
              </li>
              <li>
                <strong>Email addresses are never exposed</strong> to other users or in public page
                metadata.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-[1.5rem] text-ink">4. Planned third-party services</h2>
            <p>
              BookLoop plans to use the following services in upcoming phases to run core features:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>MongoDB Atlas:</strong> Planned primary database for accounts, listings,
                requests, and chat history.
              </li>
              <li>
                <strong>Redis:</strong> Planned cache, rate-limiting store, job queue, and real-time
                message broker.
              </li>
              <li>
                <strong>Brevo (planned):</strong> Transactional HTTP email API for verification,
                password reset, request updates, and throttled unread-message reminders.
              </li>
              <li>
                <strong>Cloudinary (planned):</strong> Signed image uploads for book photos and
                avatars, with WebP resizing and EXIF location metadata stripped.
              </li>
              <li>
                <strong>Gemini API (planned):</strong> Server-side condition assessment from listing
                descriptions and photos to help suggest a fair price range. No user email or account
                identifiers are intended to be sent.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-[1.5rem] text-ink">5. Cookies &amp; fonts</h2>
            <p>
              Once login launches, BookLoop will use first-party, HttpOnly session cookies strictly
              for authentication and security. Fonts are self-hosted via <code>@fontsource</code>,
              so loading pages does not contact external font CDNs.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[1.5rem] text-ink">6. Account deletion &amp; contact</h2>
            <p>
              In v1, users will be able to delete their account from settings. Deletion will revoke
              sessions, disconnect active chat sessions, cancel open requests, remove active
              listings, and anonymize personal fields while keeping completed deal history
              anonymized.
            </p>
            <p>
              Questions about this draft policy can be sent to{' '}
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
