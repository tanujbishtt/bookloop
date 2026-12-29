import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { forgotPasswordSchema } from '@bookloop/shared';
import { authClient } from '../../lib/auth-client';
import { AuthLayout } from '../../components/AuthLayout';
import { Button, Card, HighlightNotice, Input } from '../../components/ui';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter a valid email address');
      return;
    }

    setSubmitting(true);
    try {
      await authClient.requestPasswordReset({
        email: parsed.data.email,
        redirectTo: `${window.location.origin}/reset-password`,
      });
      // Always show a non-enumerating confirmation message
      setSent(true);
    } catch {
      setError('Could not process your request right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Forgot password" subtitle="We will email you a link to set a new password.">
      <Card variant="calm" className="space-y-4">
        {sent ? (
          <>
            <HighlightNotice title="Check your inbox" variant="info">
              If an account exists for that email address, we sent a password reset link.
            </HighlightNotice>
            <Link
              to="/login"
              className="inline-block font-sans text-[0.9375rem] font-semibold text-ink underline"
            >
              Back to sign in
            </Link>
          </>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={error ?? undefined}
              required
            />
            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Sending link...' : 'Send reset link'}
            </Button>
            <p className="text-center font-sans text-[0.9375rem] text-graphite">
              <Link to="/login" className="font-semibold text-ink underline">
                Back to sign in
              </Link>
            </p>
          </form>
        )}
      </Card>
    </AuthLayout>
  );
}
