import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, X } from 'lucide-react';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  BOOK_SUBJECTS,
  createListingSchema,
  LISTING_CONDITIONS,
  LISTING_CONDITION_LABELS,
  LISTING_TYPES,
  LISTING_TYPE_LABELS,
  MAX_LISTING_PHOTOS,
  MAX_UPLOAD_BYTES,
  paiseToRupees,
  rupeesToPaise,
  updateListingSchema,
  type AuthListingDTO,
  type ListingCondition,
  type ListingPhotoDTO,
  type ListingType,
  type UploadRecordDTO,
  type UploadSignResponseDTO,
} from '@bookloop/shared';
import { apiFetch, ApiClientError } from '../../lib/api';
import { AppHeader } from '../../components/AppHeader';
import { SiteFooter } from '../../components/SiteFooter';
import {
  Button,
  Card,
  ErrorState,
  HighlightNotice,
  Input,
  Select,
  Skeleton,
  Textarea,
} from '../../components/ui';

interface DraftPhoto {
  uploadId: string;
  url: string;
  alt: string;
  width: number;
  height: number;
}

function ListingFormInner({ existing }: { existing?: AuthListingDTO | undefined }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isEdit = Boolean(existing);
  const isReserved = existing?.status === 'reserved';

  const knownSubject = existing
    ? (BOOK_SUBJECTS as readonly string[]).includes(existing.subject)
    : true;

  const [title, setTitle] = useState(existing?.title ?? '');
  const [author, setAuthor] = useState(existing?.author ?? '');
  const [isbn, setIsbn] = useState(existing?.isbn ?? '');
  const [edition, setEdition] = useState(existing?.edition ?? '');
  const [subjectChoice, setSubjectChoice] = useState(
    existing ? (knownSubject ? existing.subject : 'Other') : 'Computer Science',
  );
  const [customSubject, setCustomSubject] = useState(
    existing && !knownSubject ? existing.subject : '',
  );
  const [condition, setCondition] = useState<ListingCondition>(existing?.condition ?? 'good');
  const [publicationYear, setPublicationYear] = useState(
    existing?.publicationYear ? String(existing.publicationYear) : '',
  );
  const [originalRupees, setOriginalRupees] = useState(
    existing ? String(paiseToRupees(existing.originalPricePaise)) : '',
  );
  const [askingRupees, setAskingRupees] = useState(
    existing ? String(paiseToRupees(existing.askingPricePaise)) : '',
  );
  const [type, setType] = useState<ListingType>(existing?.type ?? 'sell');
  const [exchangePreferences, setExchangePreferences] = useState(
    existing?.exchangePreferences ?? '',
  );
  const [meetupArea, setMeetupArea] = useState(existing?.meetupArea ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [photos, setPhotos] = useState<DraftPhoto[]>(
    (existing?.photos ?? []).map((p: ListingPhotoDTO) => ({
      uploadId: p.uploadId,
      url: p.url,
      alt: p.alt,
      width: p.width,
      height: p.height,
    })),
  );
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploadError(null);
    if (photos.length >= MAX_LISTING_PHOTOS) {
      setUploadError(`You can upload up to ${MAX_LISTING_PHOTOS} photos.`);
      return;
    }
    if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
      setUploadError('Only JPEG, PNG, and WebP images are allowed.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError('Each image must be 5 MB or smaller.');
      return;
    }

    setUploading(true);
    try {
      const signed = await apiFetch<UploadSignResponseDTO>('/api/v1/uploads/sign', {
        method: 'POST',
        body: JSON.stringify({
          purpose: 'listing',
          mimeType: file.type,
          bytes: file.size,
        }),
      });

      const formData = new FormData();
      formData.append('file', file);
      formData.append('api_key', signed.apiKey);
      formData.append('timestamp', String(signed.timestamp));
      formData.append('signature', signed.signature);
      formData.append('public_id', signed.publicId);
      formData.append('transformation', 'c_limit,w_1600,h_1600,f_webp,q_auto,fl_strip_profile');
      formData.append('allowed_formats', 'jpg,jpeg,png,webp');

      const uploadRes = await fetch(signed.uploadUrl, {
        method: 'POST',
        body: formData,
      });
      if (!uploadRes.ok) {
        throw new Error('Image upload to storage failed');
      }

      const confirmed = await apiFetch<UploadRecordDTO>('/api/v1/uploads/confirm', {
        method: 'POST',
        body: JSON.stringify({ uploadId: signed.uploadId }),
      });

      setPhotos((prev) => [
        ...prev,
        {
          uploadId: confirmed.id,
          url: confirmed.url,
          alt: `${title || 'Book'} photo ${prev.length + 1}`,
          width: confirmed.width,
          height: confirmed.height,
        },
      ]);
    } catch (err) {
      setUploadError(
        err instanceof ApiClientError
          ? err.message
          : 'Could not upload photo right now. Check Cloudinary config in .env.',
      );
    } finally {
      setUploading(false);
    }
  }

  function removePhoto(uploadId: string) {
    setPhotos((prev) => prev.filter((p) => p.uploadId !== uploadId));
  }

  const mutation = useMutation({
    mutationFn: async (body: unknown) => {
      if (isEdit && existing) {
        return apiFetch<AuthListingDTO>(`/api/v1/listings/${existing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      }
      return apiFetch<AuthListingDTO>('/api/v1/listings', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify(body),
      });
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['listings'] });
      void queryClient.invalidateQueries({ queryKey: ['my-listings'] });
      queryClient.setQueryData(['listing', saved.id], saved);
      void navigate(`/books/${saved.id}`, { replace: true });
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : 'Could not save listing.');
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const subject = subjectChoice === 'Other' ? customSubject.trim() : subjectChoice;
    const origNum = Number(originalRupees);
    const askNum = Number(askingRupees);
    if (!Number.isFinite(origNum) || origNum < 0 || !Number.isFinite(askNum) || askNum < 0) {
      setFormError('Enter valid non-negative prices in INR.');
      return;
    }

    const pubYearNum = publicationYear.trim() ? Number(publicationYear) : undefined;
    const payload: Record<string, unknown> = {
      title,
      author,
      subject,
      description,
      condition,
      originalPricePaise: rupeesToPaise(origNum),
      askingPricePaise: rupeesToPaise(askNum),
      type,
      uploadIds: photos.map((p) => p.uploadId),
      ...(isbn.trim() ? { isbn: isbn.trim() } : {}),
      ...(edition.trim() ? { edition: edition.trim() } : {}),
      ...(pubYearNum !== undefined
        ? { publicationYear: pubYearNum }
        : isEdit
          ? { publicationYear: null }
          : {}),
      ...(exchangePreferences.trim()
        ? { exchangePreferences: exchangePreferences.trim() }
        : isEdit
          ? { exchangePreferences: null }
          : {}),
      ...(meetupArea.trim()
        ? { meetupArea: meetupArea.trim() }
        : isEdit
          ? { meetupArea: null }
          : {}),
    };

    const schema = isEdit ? updateListingSchema : createListingSchema;
    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Please check the listing fields.');
      return;
    }

    mutation.mutate(parsed.data);
  }

  return (
    <Card variant="calm">
      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-5">
        {isReserved ? (
          <HighlightNotice title="Listing locked while reserved" variant="warning">
            Price and listing type cannot be changed while a request is accepted. Cancel the
            accepted request first to update them.
          </HighlightNotice>
        ) : null}

        {formError ? (
          <HighlightNotice title="Please fix this" variant="warning">
            {formError}
          </HighlightNotice>
        ) : null}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input
            label="Book title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <Input
            label="Author"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            required
          />
          <Input
            label="ISBN (optional)"
            value={isbn}
            onChange={(e) => setIsbn(e.target.value)}
            placeholder="10 or 13 digits"
          />
          <Input
            label="Edition (optional)"
            value={edition}
            onChange={(e) => setEdition(e.target.value)}
            placeholder="e.g. 4th edition"
          />
          <Select
            label="Subject"
            value={subjectChoice}
            onChange={(e) => setSubjectChoice(e.target.value)}
          >
            {BOOK_SUBJECTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          {subjectChoice === 'Other' ? (
            <Input
              label="Custom subject"
              value={customSubject}
              onChange={(e) => setCustomSubject(e.target.value)}
              placeholder="Enter subject name"
              required
            />
          ) : (
            <Select
              label="Condition"
              value={condition}
              onChange={(e) => setCondition(e.target.value as ListingCondition)}
            >
              {LISTING_CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {LISTING_CONDITION_LABELS[c]}
                </option>
              ))}
            </Select>
          )}
          {subjectChoice === 'Other' ? (
            <Select
              label="Condition"
              value={condition}
              onChange={(e) => setCondition(e.target.value as ListingCondition)}
            >
              {LISTING_CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {LISTING_CONDITION_LABELS[c]}
                </option>
              ))}
            </Select>
          ) : null}
          <Input
            label="Publication year (optional)"
            type="number"
            min="1950"
            value={publicationYear}
            onChange={(e) => setPublicationYear(e.target.value)}
            placeholder="e.g. 2022"
            hint="Optional to list; required for a fair price estimate (Phase 6)."
          />
          <Select
            label="Listing type"
            value={type}
            disabled={isReserved}
            onChange={(e) => setType(e.target.value as ListingType)}
          >
            {LISTING_TYPES.map((t) => (
              <option key={t} value={t}>
                {LISTING_TYPE_LABELS[t]}
              </option>
            ))}
          </Select>
          <Input
            label="Original price (₹)"
            type="number"
            min="0"
            step="1"
            value={originalRupees}
            disabled={isReserved}
            onChange={(e) => setOriginalRupees(e.target.value)}
            required
          />
          <Input
            label="Asking price (₹)"
            type="number"
            min="0"
            step="1"
            value={askingRupees}
            disabled={isReserved}
            onChange={(e) => setAskingRupees(e.target.value)}
            required
          />
        </div>

        <Textarea
          label="Description & condition notes"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
          hint="Mention highlighting, creases, binding condition, or missing pages."
          required
        />

        {type !== 'sell' ? (
          <Input
            label="Exchange preferences (optional)"
            value={exchangePreferences}
            onChange={(e) => setExchangePreferences(e.target.value)}
            placeholder="e.g. Looking for Compiler Design or Computer Networks"
          />
        ) : null}

        <Input
          label="Campus meetup area (optional)"
          value={meetupArea}
          onChange={(e) => setMeetupArea(e.target.value)}
          placeholder="e.g. Main Library Steps"
          hint="Only visible to signed-in students. Never enter phone numbers or email addresses."
        />

        {/* Signed Cloudinary Photo Upload */}
        <div className="space-y-3 border-t border-graphite/20 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-sans text-[0.875rem] font-semibold text-ink">
                Photos ({photos.length}/{MAX_LISTING_PHOTOS})
              </p>
              <p className="font-sans text-[0.8125rem] text-graphite">
                JPEG, PNG, or WebP up to 5 MB each. EXIF location metadata is stripped on upload.
              </p>
            </div>
            <label className="sketch-btn inline-flex cursor-pointer items-center gap-2 border-[1.5px] border-graphite bg-paper px-3.5 py-2 font-display text-[1rem] leading-none text-ink whitespace-nowrap shadow-[var(--shadow-ink-sm)] hover:bg-surface-soft">
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              {uploading ? 'Uploading...' : 'Add photo'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={uploading || photos.length >= MAX_LISTING_PHOTOS}
                onChange={(e) => void handleFileSelect(e)}
              />
            </label>
          </div>

          {uploadError ? (
            <p role="alert" className="font-sans text-[0.8125rem] font-semibold text-error">
              {uploadError}
            </p>
          ) : null}

          {photos.length > 0 ? (
            <div className="flex flex-wrap gap-3">
              {photos.map((photo) => (
                <div
                  key={photo.uploadId}
                  className="relative h-24 w-24 overflow-hidden rounded-[var(--radius-sm)] border border-graphite/50 bg-surface-soft"
                >
                  <img
                    src={photo.url}
                    alt={photo.alt}
                    width={96}
                    height={96}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    aria-label="Remove photo"
                    onClick={() => removePhoto(photo.uploadId)}
                    className="absolute right-1 top-1 rounded-full border border-graphite bg-paper p-0.5 text-ink hover:bg-surface-soft cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <Link
            to={existing ? `/books/${existing.id}` : '/books'}
            className="sketch-btn inline-flex items-center justify-center border-[1.5px] border-graphite bg-paper px-4 py-2.5 font-display text-[1.0625rem] leading-none text-ink whitespace-nowrap shadow-[var(--shadow-ink-sm)] hover:bg-surface-soft"
          >
            Cancel
          </Link>
          <Button type="submit" disabled={mutation.isPending || uploading}>
            {mutation.isPending ? 'Saving...' : isEdit ? 'Save changes' : 'Publish listing'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function ListingFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  // Verify session early so logged-out visitors go straight to /login
  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: () => apiFetch<{ id: string }>('/api/v1/users/me'),
    retry: false,
  });

  const listingQuery = useQuery({
    queryKey: ['listing', id],
    enabled: isEdit && Boolean(meQuery.data),
    queryFn: () => apiFetch<AuthListingDTO>(`/api/v1/listings/${id}`),
  });

  useEffect(() => {
    if (meQuery.error instanceof ApiClientError && meQuery.error.status === 401) {
      void navigate('/login', { replace: true });
    }
  }, [meQuery.error, navigate]);

  return (
    <div className="flex min-h-[100svh] flex-col bg-notebook">
      <AppHeader />

      <main className="mx-auto w-full max-w-[820px] flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-[2.5rem] leading-[1.12] text-ink">
            {isEdit ? 'Edit listing' : 'Sell or exchange a book'}
          </h1>
          <p className="font-sans text-[0.96875rem] text-graphite">
            Describe condition honestly. Your email is never shown to other students.
          </p>
        </div>

        {meQuery.isLoading || (isEdit && listingQuery.isLoading) ? (
          <Card variant="calm" className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-28 w-full" />
          </Card>
        ) : isEdit && listingQuery.error ? (
          <ErrorState
            message="Could not load this listing for editing."
            onRetry={() => void listingQuery.refetch()}
          />
        ) : isEdit && listingQuery.data && !listingQuery.data.isOwner ? (
          <ErrorState message="You can only edit your own listings." />
        ) : (
          <ListingFormInner key={listingQuery.data?.id ?? 'new'} existing={listingQuery.data} />
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
