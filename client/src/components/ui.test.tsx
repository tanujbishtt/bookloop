import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button, HighlightNotice, Input, Modal } from './ui';

describe('base UI components', () => {
  it('renders ghost button with navy ink text and prevents wrapping', () => {
    render(<Button variant="ghost">Sell a book</Button>);
    const button = screen.getByRole('button', { name: 'Sell a book' });
    expect(button.className).toContain('text-ink');
    expect(button.className).toContain('whitespace-nowrap');
  });

  it('wires input label and error text accessibly', () => {
    render(<Input label="Publication year" error="Required for an estimate" />);
    const input = screen.getByLabelText('Publication year');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Required for an estimate');
  });

  it('renders highlighter notice with dark border and navy ink text', () => {
    render(<HighlightNotice title="Expires today">Reply before midnight.</HighlightNotice>);
    const note = screen.getByRole('note');
    expect(note.className).toContain('bg-highlighter');
    expect(note.className).toContain('border-graphite');
    expect(note.className).toContain('text-ink');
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
