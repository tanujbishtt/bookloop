import { randomUUID } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  type AllowedImageMimeType,
  type UploadPurpose,
  type UploadSignResponseDTO,
} from '@bookloop/shared';
import { CircuitBreaker, type CircuitState } from '../../lib/circuit-breaker.js';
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

function getCloudinaryHttpCode(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const direct = (err as { http_code?: unknown }).http_code;
  if (typeof direct === 'number') return direct;
  const nested = (err as { error?: { http_code?: unknown } }).error?.http_code;
  if (typeof nested === 'number') return nested;
  return undefined;
}

/**
 * Only provider faults (5xx, timeouts, network errors) should trip the Cloudinary breaker.
 * Caller/user errors (4xx: invalid type, too large, asset not found) never count as outages.
 */
export function isCloudinaryProviderFailure(err: unknown): boolean {
  if (err instanceof AppError && err.statusCode >= 400 && err.statusCode < 500) {
    return false;
  }
  const code = getCloudinaryHttpCode(err);
  if (code !== undefined && code >= 400 && code < 500) {
    return false;
  }
  return true;
}

export class CloudinaryStorageProvider implements ImageStorageProvider {
  private readonly cloudName: string;
  private readonly apiKey: string;
  private readonly apiSecret: string;
  private readonly breaker: CircuitBreaker;

  constructor(options: {
    cloudName: string;
    apiKey: string;
    apiSecret: string;
    failureThreshold?: number;
    resetTimeoutMs?: number;
    timeoutMs?: number;
  }) {
    this.cloudName = options.cloudName;
    this.apiKey = options.apiKey;
    this.apiSecret = options.apiSecret;
    this.breaker = new CircuitBreaker({
      name: 'cloudinary',
      failureThreshold: options.failureThreshold ?? 5,
      resetTimeoutMs: options.resetTimeoutMs ?? 30_000,
      timeoutMs: options.timeoutMs ?? 8_000,
      shouldCountFailure: isCloudinaryProviderFailure,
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

  public getBreakerState(): CircuitState {
    return this.breaker.getState();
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
      let resource: {
        public_id: string;
        format: string;
        bytes: number;
        width: number;
        height: number;
      };

      try {
        resource = (await cloudinary.api.resource(publicId, {
          resource_type: 'image',
        })) as typeof resource;
      } catch (err) {
        if (getCloudinaryHttpCode(err) === 404) {
          throw new AppError(404, 'ASSET_NOT_FOUND', 'Uploaded image was not found in storage');
        }
        throw err;
      }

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
      try {
        await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
      } catch (err) {
        if (getCloudinaryHttpCode(err) === 404) {
          return;
        }
        throw err;
      }
    });
  }
}
