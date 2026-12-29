import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { authClient } from '../lib/auth-client';

export function AppHeader() {
  const { data: session } = authClient.useSession();

  return (
    <header className="sticky top-0 z-[var(--z-sticky-nav)] border-b-[1.5px] border-graphite/40 bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2 text-ink">
          <BookOpen className="h-6 w-6 shrink-0 text-accent" aria-hidden="true" />
          <span className="font-display text-[1.5rem] leading-none whitespace-nowrap">
            BookLoop
          </span>
        </Link>

        <nav aria-label="App navigation" className="flex items-center gap-3 sm:gap-5">
          <Link
            to="/books"
            className="font-sans text-[0.9375rem] font-semibold text-ink hover:underline whitespace-nowrap"
          >
            Books
          </Link>
          {session?.user ? (
            <>
              <Link
                to="/sell"
                className="font-sans text-[0.9375rem] font-semibold text-ink hover:underline whitespace-nowrap"
              >
                Sell
              </Link>
              <Link
                to="/saved"
                className="hidden font-sans text-[0.9375rem] font-semibold text-ink hover:underline whitespace-nowrap sm:inline"
              >
                Saved
              </Link>
              <Link
                to="/my-listings"
                className="hidden font-sans text-[0.9375rem] font-semibold text-ink hover:underline whitespace-nowrap md:inline"
              >
                My listings
              </Link>
              <Link
                to="/settings/profile"
                className="sketch-btn inline-flex items-center justify-center border-[1.5px] border-graphite bg-paper px-3 py-1.5 font-display text-[0.95rem] leading-none text-ink whitespace-nowrap shadow-[var(--shadow-ink-sm)] hover:bg-surface-soft"
              >
                Profile
              </Link>
            </>
          ) : (
            <Link
              to="/login"
              className="sketch-btn inline-flex items-center justify-center border-[1.5px] border-graphite bg-paper px-3 py-1.5 font-display text-[0.95rem] leading-none text-ink whitespace-nowrap shadow-[var(--shadow-ink-sm)] hover:bg-surface-soft"
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
