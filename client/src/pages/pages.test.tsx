import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { LandingPage } from './LandingPage';
import { PrivacyPage } from './PrivacyPage';
import { TermsPage } from './TermsPage';

describe('Landing, Privacy, and Terms pages', () => {
  it('links to /books and /sell and shows real footer links on LandingPage', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', { name: /Pass textbooks on without the guesswork/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Browse books/i })).toHaveAttribute('href', '/books');
    expect(screen.getByRole('link', { name: /Sell a book/i })).toHaveAttribute('href', '/sell');
    expect(screen.getByRole('link', { name: /tanujb522@gmail\.com/i })).toHaveAttribute(
      'href',
      'mailto:tanujb522@gmail.com',
    );
    expect(screen.getByRole('link', { name: /GitHub repository/i })).toHaveAttribute(
      'href',
      'https://github.com/tanujbishtt/bookloop',
    );
    expect(screen.getByText(/Copyright 2026 BookLoop/i)).toBeInTheDocument();
  });

  it('labels PrivacyPage as a draft and lists Brevo, Cloudinary, and Gemini as planned', () => {
    render(
      <MemoryRouter>
        <PrivacyPage />
      </MemoryRouter>,
    );
    expect(screen.getByText('Draft for review')).toBeInTheDocument();
    expect(screen.getByText(/Brevo/i)).toBeInTheDocument();
    expect(screen.getByText(/Cloudinary/i)).toBeInTheDocument();
    expect(screen.getByText(/Gemini API/i)).toBeInTheDocument();
  });

  it('labels TermsPage as a draft and states no payments or delivery in v1', () => {
    render(
      <MemoryRouter>
        <TermsPage />
      </MemoryRouter>,
    );
    expect(screen.getByText('Draft for review')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /No payments or delivery in v1/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Brevo/i)).toBeInTheDocument();
    expect(screen.getByText(/Cloudinary/i)).toBeInTheDocument();
    expect(screen.getByText(/Gemini API/i)).toBeInTheDocument();
  });
});
