import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { resetPasswordFormSchema } from '@bookloop/shared';
import { authClient } from '../../lib/auth-client';
import { AuthLayout } from '../../components/AuthLayout';
import { Button, Card, HighlightNotice, Input } from '../../components/ui';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    if (!token) {
      setFormError('Reset token is missing. Please open the link from your email again.');
      return;
    }

    const parsed = resetPasswordFormSchema.safeParse({ newPassword, confirmPassword });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        nextErrors[String(issue.path[0] ?? 'form')] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const result = await authClient.resetPassword({
        newPassword: parsed.data.newPassword,
        token,
      });
      if (result.error) {
        setFormError(result.error.message ?? 'This reset link is invalid or expired.');
        return;
      }
      setDone(true);
    } catch {
      setFormError('Could not reset your password right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Reset password" subtitle="Choose a new password (at least 10 characters).">
      <Card variant="calm" className="space-y-4">
        {done ? (
          <>
            <HighlightNotice title="Password updated" variant="info">
              Your password has been changed. You can sign in with it now.
            </HighlightNotice>
            <Link
              to="/login"
              className="inline-block font-sans text-[0.9375rem] font-semibold text-ink underline"
            >
              Go to sign in
            </Link>
          </>
        ) : !token ? (
          <HighlightNotice title="Missing reset link" variant="warning">
            Open the password reset link directly from your email, or{' '}
            <Link to="/forgot-password" className="font-semibold underline">
              request a new one
            </Link>
            .
          </HighlightNotice>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
            {formError ? (
              <HighlightNotice title="Reset failed" variant="warning">
                {formError}
              </HighlightNotice>
            ) : null}

            <Input
              label="New password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              error={fieldErrors.newPassword}
              required
            />
            <Input
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={fieldErrors.confirmPassword}
              required
            />
            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Updating...' : 'Update password'}
            </Button>
          </form>
        )}
      </Card>
    </AuthLayout>
  );
}
