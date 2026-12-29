import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { signupFormSchema } from '@bookloop/shared';
import { authClient } from '../../lib/auth-client';
import { AuthLayout } from '../../components/AuthLayout';
import { Button, Card, HighlightNotice, Input } from '../../components/ui';

export function SignupPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = signupFormSchema.safeParse({ name, email, password });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const result = await authClient.signUp.email({
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
        callbackURL: `${window.location.origin}/verify-email`,
      });

      if (result.error) {
        setFormError(result.error.message ?? 'Could not create your account. Please try again.');
        return;
      }
      setSubmitted(true);
    } catch {
      setFormError('Could not reach the server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Create account"
      subtitle="Use your eligible college email address to join BookLoop."
    >
      <Card variant="calm" className="space-y-5">
        {submitted ? (
          <div className="space-y-4">
            <HighlightNotice title="Check your inbox" variant="info">
              We sent a verification link to your email address. Open the link to verify your
              account before signing in.
            </HighlightNotice>
            <p className="font-sans text-[0.9375rem] text-graphite">
              Already verified?{' '}
              <Link to="/login" className="font-semibold text-ink underline">
                Sign in
              </Link>
              .
            </p>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
            {formError ? (
              <HighlightNotice title="Sign up failed" variant="warning">
                {formError}
              </HighlightNotice>
            ) : null}

            <Input
              label="Full name"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={fieldErrors.name}
              required
            />
            <Input
              label="College email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              hint="Your email is never shown to other students."
              error={fieldErrors.email}
              required
            />
            <Input
              label="Password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              hint="At least 10 characters."
              error={fieldErrors.password}
              required
            />

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Creating account...' : 'Create account'}
            </Button>

            <p className="pt-1 text-center font-sans text-[0.9375rem] text-graphite">
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-ink underline">
                Sign in
              </Link>
            </p>
          </form>
        )}
      </Card>
    </AuthLayout>
  );
}
