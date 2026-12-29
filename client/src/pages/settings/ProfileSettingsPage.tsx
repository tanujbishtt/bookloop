import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { updateProfileSchema, type CurrentUserProfile } from '@bookloop/shared';
import { apiFetch, ApiClientError } from '../../lib/api';
import { AuthLayout } from '../../components/AuthLayout';
import {
  Button,
  Card,
  ErrorState,
  HighlightNotice,
  Input,
  Skeleton,
  Textarea,
} from '../../components/ui';

function ProfileForm({ initial }: { initial: CurrentUserProfile }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(initial.name);
  const [campus, setCampus] = useState(initial.campus ?? '');
  const [bio, setBio] = useState(initial.bio ?? '');
  const [emailOnRequest, setEmailOnRequest] = useState(initial.notificationPrefs.emailOnRequest);
  const [emailOnMessageReminder, setEmailOnMessageReminder] = useState(
    initial.notificationPrefs.emailOnMessageReminder,
  );
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (payload: unknown) =>
      apiFetch<CurrentUserProfile>('/api/v1/users/me', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['me'], updated);
      setSaved(true);
      setFormError(null);
    },
    onError: (err) => {
      setSaved(false);
      setFormError(err instanceof Error ? err.message : 'Could not update your profile.');
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    setFormError(null);

    const parsed = updateProfileSchema.safeParse({
      name,
      campus,
      bio,
      notificationPrefs: { emailOnRequest, emailOnMessageReminder },
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Please check your profile fields.');
      return;
    }

    mutation.mutate(parsed.data);
  }

  return (
    <Card variant="calm">
      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-5">
        {saved ? (
          <HighlightNotice title="Profile saved" variant="info">
            Your changes have been saved.
          </HighlightNotice>
        ) : null}

        {formError ? (
          <HighlightNotice title="Could not save" variant="warning">
            {formError}
          </HighlightNotice>
        ) : null}

        <Input label="Display name" value={name} onChange={(e) => setName(e.target.value)} />
        <Input
          label="College email (private)"
          value={initial.email}
          disabled
          hint="Never shown to other users."
        />
        <Input
          label="Campus (optional)"
          value={campus}
          onChange={(e) => setCampus(e.target.value)}
          placeholder="e.g. Main Campus"
        />
        <Textarea
          label="Short bio (optional)"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          rows={3}
          hint="Max 280 characters. Do not share your phone number or email."
        />

        <fieldset className="space-y-2 border-t border-graphite/20 pt-4">
          <legend className="font-sans text-[0.875rem] font-semibold text-ink">
            Email notifications
          </legend>
          <label className="flex cursor-pointer items-center gap-2.5 font-sans text-[0.9375rem] text-graphite">
            <input
              type="checkbox"
              checked={emailOnRequest}
              onChange={(e) => setEmailOnRequest(e.target.checked)}
              className="h-4 w-4 accent-[#0E2A5C]"
            />
            Buy and exchange request updates
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 font-sans text-[0.9375rem] text-graphite">
            <input
              type="checkbox"
              checked={emailOnMessageReminder}
              onChange={(e) => setEmailOnMessageReminder(e.target.checked)}
              className="h-4 w-4 accent-[#0E2A5C]"
            />
            Throttled unread chat reminders
          </label>
        </fieldset>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <Link
            to="/settings/account"
            className="font-sans text-[0.9375rem] font-semibold text-ink underline"
          >
            Manage or delete account
          </Link>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving...' : 'Save profile'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function ProfileSettingsPage() {
  const navigate = useNavigate();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['me'],
    queryFn: () => apiFetch<CurrentUserProfile>('/api/v1/users/me'),
    retry: false,
  });

  useEffect(() => {
    if (error instanceof ApiClientError && error.status === 401) {
      void navigate('/login', { replace: true });
    }
  }, [error, navigate]);

  return (
    <AuthLayout
      wide
      title="Profile settings"
      subtitle="Only your name, campus, and bio are visible to signed-in students. Your email stays private."
      navAction={
        <Link
          to="/settings/account"
          className="font-sans text-[0.9375rem] font-semibold text-ink hover:underline whitespace-nowrap"
        >
          Account &amp; security
        </Link>
      }
    >
      {isLoading ? (
        <Card variant="calm" className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-24 w-full" />
        </Card>
      ) : error && !(error instanceof ApiClientError && error.status === 401) ? (
        <ErrorState
          message="Could not load your profile right now."
          onRetry={() => void refetch()}
        />
      ) : data ? (
        <ProfileForm key={data.id} initial={data} />
      ) : null}
    </AuthLayout>
  );
}
