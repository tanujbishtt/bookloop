import { Link } from 'react-router-dom';
import { BookOpen, Mail } from 'lucide-react';
import { GitHubIcon } from './SketchDoodles';

export function SiteFooter() {
  return (
    <footer className="relative z-10 border-t-[1.5px] border-graphite/35 bg-paper">
      <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="space-y-2">
            <Link to="/" className="inline-flex items-center gap-2 text-ink">
              <BookOpen className="h-5 w-5 text-accent" aria-hidden="true" />
              <span className="font-display text-[1.5rem] leading-none">BookLoop</span>
            </Link>
            <p className="max-w-[42ch] font-sans text-[0.9375rem] text-graphite">
              Second-hand textbook exchange built for college students. Currently in active
              development — no payments or delivery in v1.
            </p>
          </div>

          <div className="flex flex-wrap gap-10 font-sans text-[0.9375rem]">
            <nav aria-label="Footer navigation" className="flex flex-col gap-2">
              <p className="font-bold text-ink">Links</p>
              <Link to="/" className="text-graphite hover:text-ink hover:underline">
                Home
              </Link>
              <Link to="/design-preview" className="text-graphite hover:text-ink hover:underline">
                Design preview
              </Link>
              <Link to="/privacy" className="text-graphite hover:text-ink hover:underline">
                Privacy policy
              </Link>
              <Link to="/terms" className="text-graphite hover:text-ink hover:underline">
                Terms of use
              </Link>
            </nav>

            <div className="flex flex-col gap-2">
              <p className="font-bold text-ink">Contact</p>
              <a
                href="mailto:tanujb522@gmail.com"
                className="inline-flex items-center gap-1.5 text-graphite hover:text-ink hover:underline"
              >
                <Mail className="h-4 w-4 shrink-0 text-ink" aria-hidden="true" />
                tanujb522@gmail.com
              </a>
              <a
                href="https://github.com/tanujbishtt/bookloop"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-graphite hover:text-ink hover:underline"
              >
                <GitHubIcon className="h-4 w-4 shrink-0 text-ink" />
                GitHub repository
              </a>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-graphite/20 pt-5 font-sans text-[0.875rem] text-graphite">
          <span>Copyright 2026 BookLoop</span>
          <span>Built by Tanuj Bisht · TBI-GEU Winter Internship 2026</span>
        </div>
      </div>
    </footer>
  );
}
