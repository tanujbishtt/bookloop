import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { SiteFooter } from './SiteFooter';

export function AuthLayout({
  title,
  subtitle,
  children,
  wide = false,
  navAction,
}: {
  title: string;
  subtitle?: string | undefined;
  children: ReactNode;
  wide?: boolean | undefined;
  navAction?: ReactNode | undefined;
}) {
  return (
    <div className="flex min-h-[100svh] flex-col bg-notebook">
      <header className="sticky top-0 z-[var(--z-sticky-nav)] border-b-[1.5px] border-graphite/40 bg-paper/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="flex shrink-0 items-center gap-2 text-ink">
            <BookOpen className="h-6 w-6 text-accent" aria-hidden="true" />
            <span className="font-display text-[1.5rem] leading-none whitespace-nowrap">
              BookLoop
            </span>
          </Link>
          <div className="flex items-center gap-3">
            {navAction ?? (
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 font-sans text-[0.9375rem] font-semibold text-ink hover:underline whitespace-nowrap"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Home
              </Link>
            )}
          </div>
        </div>
      </header>

      <main
        className={`mx-auto w-full flex-1 px-4 py-10 sm:px-6 ${wide ? 'max-w-[760px]' : 'max-w-[480px]'}`}
      >
        <div className="mb-6 space-y-1.5">
          <h1 className="text-[2.5rem] leading-[1.12] text-ink">{title}</h1>
          {subtitle ? (
            <p className="font-sans text-[0.96875rem] text-graphite">{subtitle}</p>
          ) : null}
        </div>
        {children}
      </main>

      <SiteFooter />
    </div>
  );
}
