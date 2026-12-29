import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { Card, HighlightNotice } from '../components/ui';

export function FoundationHomePage() {
  return (
    <div className="flex min-h-[100svh] items-center justify-center bg-notebook px-4 py-12">
      <Card className="w-full max-w-lg space-y-5 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-graphite/40 bg-surface-soft text-accent">
          <BookOpen className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-[2.5rem] leading-tight text-ink">BookLoop</h1>
        <p className="font-sans text-[1rem] text-graphite">
          Phase 1 foundation is ready. Review the design system preview before we build the full
          landing page.
        </p>
        <HighlightNotice title="Checkpoint" variant="info" className="text-left">
          Open the component preview to check colors, fonts, spacing, and mobile responsiveness.
        </HighlightNotice>
        <Link
          to="/design-preview"
          className="inline-flex items-center justify-center rounded-[var(--radius-md)] border border-accent bg-accent px-5 py-3 font-display text-[1.125rem] leading-none text-paper whitespace-nowrap transition-[background-color,box-shadow,transform] duration-200 ease-out hover:bg-accent-hover hover:shadow-[var(--shadow-lift)] active:-translate-y-px"
        >
          Open design preview
        </Link>
      </Card>
    </div>
  );
}
