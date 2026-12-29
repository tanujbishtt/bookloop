import { Schema, model, type Document, type Model } from 'mongoose';
import {
  AI_ASSESSMENT_STATUSES,
  LISTING_CONDITIONS,
  LISTING_STATUSES,
  LISTING_TYPES,
  type AiAssessmentStatus,
  type ListingCondition,
  type ListingStatus,
  type ListingType,
} from '@bookloop/shared';

export interface ListingPhotoSubdoc {
  uploadId: string;
  publicId: string;
  url: string;
  width: number;
  height: number;
  alt: string;
  order: number;
}

export interface ListingAiAssessmentSubdoc {
  formulaLowPaise: number | null;
  formulaHighPaise: number | null;
  formulaVersion: string | null;
  llmConditionScore: number | null;
  llmConditionLabel: string | null;
  llmNotes: string | null;
  llmStatus: AiAssessmentStatus;
  finalLowPaise: number | null;
  finalHighPaise: number | null;
  assessedAt: Date | null;
}

export interface ListingDoc extends Document {
  sellerId: string;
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
  meetupArea: string | null;
  photos: ListingPhotoSubdoc[];
  status: ListingStatus;
  reservedByRequestId: string | null;
  aiPriceAssessment: ListingAiAssessmentSubdoc;
  savedCount: number;
  viewCount: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const photoSchema = new Schema<ListingPhotoSubdoc>(
  {
    uploadId: { type: String, required: true },
    publicId: { type: String, required: true },
    url: { type: String, required: true },
    width: { type: Number, required: true, min: 0 },
    height: { type: Number, required: true, min: 0 },
    alt: { type: String, required: true, maxlength: 180 },
    order: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const aiAssessmentSchema = new Schema<ListingAiAssessmentSubdoc>(
  {
    formulaLowPaise: { type: Number, default: null },
    formulaHighPaise: { type: Number, default: null },
    formulaVersion: { type: String, default: null },
    llmConditionScore: { type: Number, default: null },
    llmConditionLabel: { type: String, default: null },
    llmNotes: { type: String, default: null },
    llmStatus: { type: String, enum: AI_ASSESSMENT_STATUSES, default: 'skipped' },
    finalLowPaise: { type: Number, default: null },
    finalHighPaise: { type: Number, default: null },
    assessedAt: { type: Date, default: null },
  },
  { _id: false },
);

const listingSchema = new Schema<ListingDoc>(
  {
    sellerId: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    author: { type: String, required: true, trim: true, maxlength: 120 },
    isbn: { type: String, default: null },
    edition: { type: String, default: null, maxlength: 40 },
    subject: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    condition: { type: String, enum: LISTING_CONDITIONS, required: true },
    publicationYear: { type: Number, default: null },
    originalPricePaise: { type: Number, required: true, min: 0 },
    askingPricePaise: { type: Number, required: true, min: 0 },
    type: { type: String, enum: LISTING_TYPES, required: true },
    exchangePreferences: { type: String, default: null, maxlength: 300 },
    meetupArea: { type: String, default: null, maxlength: 120 },
    photos: { type: [photoSchema], default: [] },
    status: { type: String, enum: LISTING_STATUSES, default: 'available' },
    reservedByRequestId: { type: String, default: null },
    aiPriceAssessment: {
      type: aiAssessmentSchema,
      default: () => ({ llmStatus: 'skipped' }),
    },
    savedCount: { type: Number, default: 0, min: 0 },
    viewCount: { type: Number, default: 0, min: 0 },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'listings' },
);

// Query indexes matching docs/PLAN.md §3
listingSchema.index({ status: 1, createdAt: -1, _id: -1 });
listingSchema.index({ status: 1, askingPricePaise: 1, _id: 1 });
listingSchema.index({ status: 1, askingPricePaise: -1, _id: -1 });
listingSchema.index({ status: 1, subject: 1, type: 1, condition: 1, createdAt: -1 });
listingSchema.index({ sellerId: 1, status: 1, createdAt: -1 });
listingSchema.index({ isbn: 1 }, { sparse: true });

export const ListingModel: Model<ListingDoc> = model<ListingDoc>('Listing', listingSchema);
