import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Badge, Button, EmptyState, HighlightNotice, Input, Modal } from './ui';
import { CompactBookCard, FeaturedBookCard } from './BookCard';

describe('base UI components', () => {
  it('renders ghost button with navy ink text and prevents wrapping', () => {
    render(<Button variant="ghost">Sell a book</Button>);
    const button = screen.getByRole('button', { name: 'Sell a book' });
    expect(button.className).toContain('text-ink');
    expect(button.className).toContain('whitespace-nowrap');
  });

  it('uses neutral grey classes for disabled primary buttons', () => {
    render(
      <Button variant="primary" disabled>
        Disabled
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Disabled' });
    expect(button).toBeDisabled();
    expect(button.className).toContain('disabled:bg-surface-soft');
    expect(button.className).toContain('disabled:text-graphite/75');
    expect(button.className).not.toContain('disabled:opacity-60');
  });

  it('uses ink blue (not green) for available badge', () => {
    render(<Badge tone="available">Available</Badge>);
    const badge = screen.getByText('Available');
    expect(badge.className).toContain('text-ink');
    expect(badge.className).toContain('border-ink');
    expect(badge.className).not.toContain('success');
  });

  it('keeps Clear filters in EmptyState as an outline ghost button', () => {
    render(
      <EmptyState
        title="No books"
        description="Try another filter."
        actionLabel="Clear filters"
        onAction={vi.fn()}
      />,
    );
    const btn = screen.getByRole('button', { name: 'Clear filters' });
    expect(btn.className).toContain('text-ink');
    expect(btn.className).not.toContain('bg-accent');
  });

  it('wires input label and error text accessibly', () => {
    render(<Input label="Publication year" error="Required for an estimate" />);
    const input = screen.getByLabelText('Publication year');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Required for an estimate');
  });

  it('uses yellow only for warning notices and neutral surface for info notices', () => {
    const { rerender } = render(
      <HighlightNotice title="Listing locked while reserved" variant="warning">
        Cancel the accepted request first to edit.
      </HighlightNotice>,
    );
    const warning = screen.getByRole('note');
    expect(warning.className).toContain('bg-highlighter');
    expect(warning.className).toContain('border-graphite');
    expect(warning.className).toContain('text-ink');

    rerender(
      <HighlightNotice title="Student privacy" variant="info">
        Sign in to see seller details.
      </HighlightNotice>,
    );
    const info = screen.getByRole('status');
    expect(info.className).toContain('bg-surface-soft');
    expect(info.className).not.toContain('bg-highlighter');
    expect(info.className).toContain('text-ink');
  });

  it('does not repeat Sell or exchange on FeaturedBookCard and renders CompactBookCard', () => {
    const book = {
      title: 'Operating System Concepts',
      author: 'Silberschatz',
      condition: 'good' as const,
      typeLabel: 'Sell or exchange' as const,
      pricePaise: 38000,
    };
    const { unmount } = render(<FeaturedBookCard book={book} />);
    expect(screen.getAllByText('Sell or exchange')).toHaveLength(1);
    unmount();

    render(<CompactBookCard book={book} />);
    expect(screen.getByText('Operating System Concepts')).toBeInTheDocument();
    expect(screen.getByText('₹380')).toBeInTheDocument();
  });

  it('closes modal when Escape is pressed', () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Confirm">
        Body copy
      </Modal>,
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
