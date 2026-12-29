import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { deleteAccountSchema } from '@bookloop/shared';
import { apiFetch } from '../../lib/api';
import { authClient } from '../../lib/auth-client';
import { AuthLayout } from '../../components/AuthLayout';
import { Button, Card, HighlightNotice, Input } from '../../components/ui';

export function AccountSettingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleSignOut() {
    await authClient.signOut();
    queryClient.clear();
    void navigate('/login', { replace: true });
  }

  async function handleDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = deleteAccountSchema.safeParse({ password, confirmText });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please enter your password and type DELETE.');
      return;
    }

    setDeleting(true);
    try {
      await apiFetch<{ deleted: true }>('/api/v1/users/me', {
        method: 'DELETE',
        body: JSON.stringify(parsed.data),
      });
      queryClient.clear();
      void navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete your account.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AuthLayout
      wide
      title="Account settings"
      subtitle="Sign out or permanently delete your account."
      navAction={
        <Link
          to="/settings/profile"
          className="font-sans text-[0.9375rem] font-semibold text-ink hover:underline whitespace-nowrap"
        >
          Back to profile
        </Link>
      }
    >
      <div className="space-y-6">
        <Card variant="calm" className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[1.4rem] text-ink">Sign out</h2>
            <p className="font-sans text-[0.9375rem] text-graphite">
              End your session on this browser.
            </p>
          </div>
          <Button variant="ghost" onClick={() => void handleSignOut()}>
            Sign out
          </Button>
        </Card>

        <Card variant="calm" className="space-y-4 border-error/70">
          <h2 className="text-[1.4rem] text-ink">Delete account</h2>
          <HighlightNotice title="This cannot be undone" variant="warning">
            Deleting your account revokes all sessions, removes your personal details, and
            anonymizes your profile. Completed exchange history stays anonymized.
          </HighlightNotice>

          <form onSubmit={(e) => void handleDelete(e)} noValidate className="space-y-4">
            {error ? (
              <p role="alert" className="font-sans text-[0.875rem] font-semibold text-error">
                {error}
              </p>
            ) : null}

            <Input
              label="Current password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <Input
              label="Type DELETE to confirm"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              required
            />
            <Button type="submit" variant="danger" disabled={deleting}>
              {deleting ? 'Deleting...' : 'Delete my account'}
            </Button>
          </form>
        </Card>
      </div>
    </AuthLayout>
  );
}
