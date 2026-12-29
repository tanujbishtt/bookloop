import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loginFormSchema } from '@bookloop/shared';
import { authClient } from '../../lib/auth-client';
import { AuthLayout } from '../../components/AuthLayout';
import { Button, Card, HighlightNotice, Input } from '../../components/ui';

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = loginFormSchema.safeParse({ email, password });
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
      const result = await authClient.signIn.email({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (result.error) {
        setFormError(result.error.message ?? 'Invalid email or password.');
        return;
      }

      void navigate('/settings/profile');
    } catch {
      setFormError('Could not reach the server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Sign in" subtitle="Sign in with your verified college email.">
      <Card variant="calm">
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          {formError ? (
            <HighlightNotice title="Could not sign in" variant="warning">
              {formError}
            </HighlightNotice>
          ) : null}

          <Input
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email}
            required
          />
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            required
          />

          <div className="flex justify-end">
            <Link
              to="/forgot-password"
              className="font-sans text-[0.875rem] font-semibold text-ink hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <Button type="submit" disabled={submitting} className="w-full">
            {submitting ? 'Signing in...' : 'Sign in'}
          </Button>

          <p className="pt-1 text-center font-sans text-[0.9375rem] text-graphite">
            New to BookLoop?{' '}
            <Link to="/signup" className="font-semibold text-ink underline">
              Create account
            </Link>
          </p>
        </form>
      </Card>
    </AuthLayout>
  );
}
