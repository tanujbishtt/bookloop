import { randomUUID } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  type AllowedImageMimeType,
  type UploadPurpose,
  type UploadSignResponseDTO,
} from '@bookloop/shared';
import { CircuitBreaker } from '../../lib/circuit-breaker.js';
import { AppError } from '../../lib/errors.js';

export interface VerifiedAssetInfo {
  publicId: string;
  url: string;
  mimeType: AllowedImageMimeType;
  bytes: number;
  width: number;
  height: number;
}

export interface ImageStorageProvider {
  isConfigured(): boolean;
  signUpload(input: {
    uploadId: string;
    ownerId: string;
    purpose: UploadPurpose;
  }): UploadSignResponseDTO;
  verifyAsset(publicId: string): Promise<VerifiedAssetInfo>;
  deleteAsset(publicId: string): Promise<void>;
  buildDeliveryUrl(publicId: string): string;
}

function formatToMime(format: string): AllowedImageMimeType | null {
  const f = format.toLowerCase();
  if (f === 'jpg' || f === 'jpeg') return 'image/jpeg';
  if (f === 'png') return 'image/png';
  if (f === 'webp') return 'image/webp';
  return null;
}

export class CloudinaryStorageProvider implements ImageStorageProvider {
  private readonly cloudName: string;
  private readonly apiKey: string;
  private readonly apiSecret: string;
  private readonly breaker: CircuitBreaker;

  constructor(options: { cloudName: string; apiKey: string; apiSecret: string }) {
    this.cloudName = options.cloudName;
    this.apiKey = options.apiKey;
    this.apiSecret = options.apiSecret;
    this.breaker = new CircuitBreaker({
      name: 'cloudinary',
      failureThreshold: 5,
      resetTimeoutMs: 30_000,
      timeoutMs: 8_000,
    });

    if (this.isConfigured()) {
      cloudinary.config({
        cloud_name: this.cloudName,
        api_key: this.apiKey,
        api_secret: this.apiSecret,
        secure: true,
      });
    }
  }

  public isConfigured(): boolean {
    return Boolean(this.cloudName && this.apiKey && this.apiSecret);
  }

  public buildDeliveryUrl(publicId: string): string {
    // Force WebP, auto quality, and strip EXIF metadata on delivery
    const safePublicId = encodeURI(publicId);
    return `https://res.cloudinary.com/${encodeURIComponent(this.cloudName)}/image/upload/f_webp,q_auto,fl_strip_profile/${safePublicId}`;
  }

  public signUpload(input: {
    uploadId: string;
    ownerId: string;
    purpose: UploadPurpose;
  }): UploadSignResponseDTO {
    if (!this.isConfigured()) {
      throw new AppError(
        503,
        'UPLOADS_UNAVAILABLE',
        'Image uploads are not configured on this server yet.',
      );
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `bookloop/${input.purpose}/${input.ownerId}`;
    const publicId = `${folder}/${randomUUID()}`;

    // Incoming transformation strips EXIF location data and converts to WebP (bounded dimensions)
    const transformation = 'c_limit,w_1600,h_1600,f_webp,q_auto,fl_strip_profile';
    const paramsToSign = {
      public_id: publicId,
      timestamp,
      transformation,
      allowed_formats: 'jpg,jpeg,png,webp',
    };

    const signature = cloudinary.utils.api_sign_request(paramsToSign, this.apiSecret);

    return {
      uploadId: input.uploadId,
      cloudName: this.cloudName,
      apiKey: this.apiKey,
      timestamp,
      signature,
      publicId,
      folder,
      uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(this.cloudName)}/image/upload`,
      allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
      maxBytes: MAX_UPLOAD_BYTES,
    };
  }

  public async verifyAsset(publicId: string): Promise<VerifiedAssetInfo> {
    if (!this.isConfigured()) {
      throw new AppError(503, 'UPLOADS_UNAVAILABLE', 'Image uploads are not configured.');
    }

    return this.breaker.execute(async () => {
      const resource = (await cloudinary.api.resource(publicId, {
        resource_type: 'image',
      })) as {
        public_id: string;
        format: string;
        bytes: number;
        width: number;
        height: number;
      };

      const mimeType = formatToMime(resource.format);
      if (!mimeType || !ALLOWED_IMAGE_MIME_TYPES.includes(mimeType)) {
        await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
        throw new AppError(400, 'INVALID_FILE_TYPE', 'Only JPEG, PNG, and WebP images are allowed');
      }

      if (resource.bytes > MAX_UPLOAD_BYTES) {
        await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
        throw new AppError(400, 'FILE_TOO_LARGE', 'Images must be 5 MB or smaller');
      }

      return {
        publicId: resource.public_id,
        url: this.buildDeliveryUrl(resource.public_id),
        mimeType,
        bytes: resource.bytes,
        width: resource.width,
        height: resource.height,
      };
    });
  }

  public async deleteAsset(publicId: string): Promise<void> {
    if (!this.isConfigured()) return;
    await this.breaker.execute(async () => {
      await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
    });
  }
}
