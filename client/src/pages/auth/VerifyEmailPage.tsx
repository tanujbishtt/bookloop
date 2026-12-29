import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authClient } from '../../lib/auth-client';
import { AuthLayout } from '../../components/AuthLayout';
import { Card, HighlightNotice, Skeleton } from '../../components/ui';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [state, setState] = useState<'idle' | 'verifying' | 'success' | 'error'>(
    token ? 'verifying' : 'idle',
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;

    void (async () => {
      try {
        const result = await authClient.verifyEmail({ query: { token } });
        if (!active) return;
        if (result.error) {
          setErrorMsg(result.error.message ?? 'This verification link is invalid or expired.');
          setState('error');
          return;
        }
        setState('success');
      } catch {
        if (!active) return;
        setErrorMsg('Could not verify your email right now. Please try again.');
        setState('error');
      }
    })();

    return () => {
      active = false;
    };
  }, [token]);

  return (
    <AuthLayout title="Verify email">
      <Card variant="calm" className="space-y-4">
        {state === 'verifying' ? (
          <div className="space-y-2" role="status" aria-label="Verifying email">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-full" />
          </div>
        ) : null}

        {state === 'success' ? (
          <HighlightNotice title="Email verified" variant="info">
            Your email address is confirmed. You can now open your{' '}
            <Link to="/settings/profile" className="font-semibold underline">
              profile settings
            </Link>
            .
          </HighlightNotice>
        ) : null}

        {state === 'error' ? (
          <HighlightNotice title="Verification failed" variant="warning">
            {errorMsg}
          </HighlightNotice>
        ) : null}

        {state === 'idle' ? (
          <HighlightNotice title="Check your email" variant="info">
            Open the verification link we sent to your inbox. If you need a new link, sign in or
            request another one from account settings.
          </HighlightNotice>
        ) : null}

        <div className="pt-1 font-sans text-[0.9375rem]">
          <Link to="/login" className="font-semibold text-ink underline">
            Go to sign in
          </Link>
        </div>
      </Card>
    </AuthLayout>
  );
}
