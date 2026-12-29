import { z } from 'zod';
import {
  listingConditionSchema,
  listingStatusSchema,
  listingTypeSchema,
  uploadPurposeSchema,
  type AiAssessmentStatus,
  type ListingCondition,
  type ListingStatus,
  type ListingType,
} from './enums.js';
import { paiseSchema } from './currency.js';
import { cursorQuerySchema } from './pagination.js';
import type { PublicUserProfile } from './user.js';

export const MAX_LISTING_PHOTOS = 5;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const allowedImageMimeSchema = z.enum(ALLOWED_IMAGE_MIME_TYPES);
export type AllowedImageMimeType = z.infer<typeof allowedImageMimeSchema>;

export const BOOK_SUBJECTS = [
  'Computer Science',
  'Mathematics',
  'Physics',
  'Chemistry',
  'Electronics & Communication',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Data Science & AI',
  'Economics',
  'Management',
  'Humanities',
  'Law',
  'Biology',
  'Other',
] as const;

export const LISTING_SORTS = ['newest', 'price_asc', 'price_desc', 'relevance'] as const;
export const listingSortSchema = z.enum(LISTING_SORTS);
export type ListingSort = z.infer<typeof listingSortSchema>;

export const LISTING_TYPE_LABELS: Record<ListingType, string> = {
  sell: 'Sell only',
  exchange: 'Exchange only',
  both: 'Sell or exchange',
};

const currentMaxYear = new Date().getFullYear() + 1;

export const publicationYearSchema = z
  .number()
  .int('Publication year must be a whole number')
  .min(1950, 'Enter a year of 1950 or later')
  .max(currentMaxYear, `Enter a year up to ${currentMaxYear}`);

export function normalizeIsbn(raw: string): string {
  return raw.replace(/[\s-]/g, '').toUpperCase();
}

export const isbnSchema = z
  .string()
  .trim()
  .max(24)
  .transform((v) => normalizeIsbn(v))
  .refine(
    (v) => v === '' || /^(?:\d{10}|\d{9}X|\d{13})$/.test(v),
    'Enter a valid 10-digit or 13-digit ISBN',
  );

export const uploadIdSchema = z.string().trim().min(12).max(64);

export const uploadSignSchema = z
  .object({
    purpose: uploadPurposeSchema.default('listing'),
    mimeType: allowedImageMimeSchema,
    bytes: z
      .number()
      .int()
      .min(1, 'File cannot be empty')
      .max(MAX_UPLOAD_BYTES, 'Images must be 5 MB or smaller'),
  })
  .strict();

export type UploadSignInput = z.infer<typeof uploadSignSchema>;

export const uploadConfirmSchema = z
  .object({
    uploadId: uploadIdSchema,
  })
  .strict();

export const createListingSchema = z
  .object({
    title: z.string().trim().min(2, 'Title is required').max(140, 'Title is too long'),
    author: z.string().trim().min(2, 'Author is required').max(120, 'Author is too long'),
    isbn: isbnSchema.optional(),
    edition: z.string().trim().max(40, 'Edition is too long').optional(),
    subject: z.string().trim().min(2, 'Subject is required').max(80, 'Subject is too long'),
    description: z
      .string()
      .trim()
      .min(10, 'Add a short description (at least 10 characters)')
      .max(2000, 'Description must be at most 2000 characters'),
    condition: listingConditionSchema,
    publicationYear: publicationYearSchema.optional(),
    originalPricePaise: paiseSchema,
    askingPricePaise: paiseSchema,
    type: listingTypeSchema,
    exchangePreferences: z.string().trim().max(300).optional(),
    meetupArea: z.string().trim().max(120).optional(),
    uploadIds: z
      .array(uploadIdSchema)
      .max(MAX_LISTING_PHOTOS, `You can attach up to ${MAX_LISTING_PHOTOS} photos`)
      .default([]),
  })
  .strict();

export type CreateListingInput = z.infer<typeof createListingSchema>;

export const updateListingSchema = z
  .object({
    title: z.string().trim().min(2).max(140).optional(),
    author: z.string().trim().min(2).max(120).optional(),
    isbn: isbnSchema.optional(),
    edition: z.string().trim().max(40).optional(),
    subject: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().min(10).max(2000).optional(),
    condition: listingConditionSchema.optional(),
    publicationYear: publicationYearSchema.nullable().optional(),
    originalPricePaise: paiseSchema.optional(),
    askingPricePaise: paiseSchema.optional(),
    type: listingTypeSchema.optional(),
    exchangePreferences: z.string().trim().max(300).nullable().optional(),
    meetupArea: z.string().trim().max(120).nullable().optional(),
    uploadIds: z.array(uploadIdSchema).max(MAX_LISTING_PHOTOS).optional(),
  })
  .strict();

export type UpdateListingInput = z.infer<typeof updateListingSchema>;

export const listingSearchQuerySchema = cursorQuerySchema.extend({
  q: z.string().trim().max(120).optional(),
  subject: z.string().trim().max(80).optional(),
  type: listingTypeSchema.optional(),
  condition: listingConditionSchema.optional(),
  status: listingStatusSchema.exclude(['removed']).optional(),
  minPricePaise: z.coerce.number().int().min(0).max(100_000_000).optional(),
  maxPricePaise: z.coerce.number().int().min(0).max(100_000_000).optional(),
  sort: listingSortSchema.default('newest'),
});

export type ListingSearchQuery = z.infer<typeof listingSearchQuerySchema>;

export interface ListingPhotoDTO {
  uploadId: string;
  publicId: string;
  url: string;
  width: number;
  height: number;
  alt: string;
  order: number;
}

export interface ListingAiSummaryDTO {
  formulaLowPaise: number | null;
  formulaHighPaise: number | null;
  llmStatus: AiAssessmentStatus;
  finalLowPaise: number | null;
  finalHighPaise: number | null;
  assessedAt: string | null;
}

/**
 * Listing DTO returned to LOGGED-OUT visitors.
 * Strictly omits seller profile and meetupArea on the server.
 */
export interface PublicListingDTO {
  id: string;
  title: string;
  author: string;
  isbn: string | null;
  edition: string | null;
  subject: string;
  description: string;
  condition: ListingCondition;
  publicationYear: number | null;
  originalPricePaise: number;
  askingPricePaise: number;
  type: ListingType;
  exchangePreferences: string | null;
  photos: ListingPhotoDTO[];
  status: ListingStatus;
  aiPriceAssessment: ListingAiSummaryDTO;
  savedCount: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * Listing DTO returned to AUTHENTICATED users.
 * Adds seller public profile (never email/phone) and campus meetupArea.
 */
export interface AuthListingDTO extends PublicListingDTO {
  seller: PublicUserProfile | null;
  meetupArea: string | null;
  isSaved: boolean;
  isOwner: boolean;
}

export interface UploadRecordDTO {
  id: string;
  publicId: string;
  url: string;
  mimeType: AllowedImageMimeType;
  bytes: number;
  width: number;
  height: number;
  status: 'pending' | 'attached' | 'deleted';
}

export interface UploadSignResponseDTO {
  uploadId: string;
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  publicId: string;
  folder: string;
  uploadUrl: string;
  allowedFormats: string[];
  maxBytes: number;
}
