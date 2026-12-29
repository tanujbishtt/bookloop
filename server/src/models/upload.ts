import { Schema, model, type Document, type Model } from 'mongoose';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  UPLOAD_PURPOSES,
  UPLOAD_STATUSES,
  type AllowedImageMimeType,
  type UploadPurpose,
  type UploadStatus,
} from '@bookloop/shared';

export interface UploadDoc extends Document {
  ownerId: string;
  publicId: string;
  url: string | null;
  mimeType: AllowedImageMimeType;
  bytes: number;
  width: number;
  height: number;
  purpose: UploadPurpose;
  status: UploadStatus;
  listingId: string | null;
  expiresAt: Date | null;
  /** Set once the backing asset has been destroyed in Cloudinary (or confirmed absent). */
  purgedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const uploadSchema = new Schema<UploadDoc>(
  {
    ownerId: { type: String, required: true, index: true },
    publicId: { type: String, required: true, unique: true },
    url: { type: String, default: null },
    mimeType: { type: String, enum: ALLOWED_IMAGE_MIME_TYPES, required: true },
    bytes: { type: Number, required: true, min: 1 },
    width: { type: Number, default: 0, min: 0 },
    height: { type: Number, default: 0, min: 0 },
    purpose: { type: String, enum: UPLOAD_PURPOSES, required: true },
    status: { type: String, enum: UPLOAD_STATUSES, required: true, default: 'pending' },
    listingId: { type: String, default: null },
    expiresAt: { type: Date, default: null },
    purgedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'uploads' },
);

uploadSchema.index({ ownerId: 1, purpose: 1, status: 1 });
uploadSchema.index({ status: 1, expiresAt: 1 });
uploadSchema.index({ status: 1, purgedAt: 1 });

export const UploadModel: Model<UploadDoc> = model<UploadDoc>('Upload', uploadSchema);
