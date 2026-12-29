import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  signUpEmail: vi.fn(),
  signInEmail: vi.fn(),
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
  verifyEmail: vi.fn(),
}));

vi.mock('../../lib/auth-client', () => ({
  authClient: {
    signUp: { email: mocks.signUpEmail },
    signIn: { email: mocks.signInEmail },
    requestPasswordReset: mocks.requestPasswordReset,
    resetPassword: mocks.resetPassword,
    verifyEmail: mocks.verifyEmail,
    signOut: vi.fn(),
  },
}));

import { SignupPage } from './SignupPage';
import { ForgotPasswordPage } from './ForgotPasswordPage';
import { ResetPasswordPage } from './ResetPasswordPage';

describe('Auth pages', () => {
  it('validates signup password length and submits valid college signup', async () => {
    mocks.signUpEmail.mockResolvedValueOnce({ data: { user: { id: '1' } }, error: null });

    render(
      <MemoryRouter>
        <SignupPage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Asha Verma' } });
    fireEvent.change(screen.getByLabelText('College email'), {
      target: { value: 'asha@geu.ac.in' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText(/at least 10 characters/i)).toBeInTheDocument();
    expect(mocks.signUpEmail).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'strong-passphrase-123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => expect(mocks.signUpEmail).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Check your inbox')).toBeInTheDocument();
  });

  it('always shows non-enumerating confirmation on ForgotPasswordPage', async () => {
    mocks.requestPasswordReset.mockResolvedValueOnce({ data: {}, error: null });

    render(
      <MemoryRouter>
        <ForgotPasswordPage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'nobody@geu.ac.in' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(
      await screen.findByText(/If an account exists for that email address/i),
    ).toBeInTheDocument();
  });

  it('warns when reset token is missing and rejects mismatched passwords', async () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/reset-password']}>
        <ResetPasswordPage />
      </MemoryRouter>,
    );
    expect(screen.getByText('Missing reset link')).toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter initialEntries={['/reset-password?token=abc']}>
        <ResetPasswordPage />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText('New password'), {
      target: { value: 'new-passphrase-123' },
    });
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'different-passphrase' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update password' }));

    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument();
    expect(mocks.resetPassword).not.toHaveBeenCalled();
  });
});
