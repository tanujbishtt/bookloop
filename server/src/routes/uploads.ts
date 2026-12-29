import { Router, type NextFunction, type Request, type Response } from 'express';
import { Types } from 'mongoose';
import {
  uploadConfirmSchema,
  uploadSignSchema,
  type ApiSuccess,
  type UploadRecordDTO,
  type UploadSignResponseDTO,
} from '@bookloop/shared';
import { UploadModel } from '../models/upload.js';
import type { ImageStorageProvider } from '../services/uploads/cloudinary.js';
import { AppError } from '../lib/errors.js';

const PENDING_TTL_MS = 24 * 60 * 60 * 1000;

export interface UploadsRouterOptions {
  storage: ImageStorageProvider;
  requireAuth: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  rateLimitMiddleware?: (req: Request, res: Response, next: NextFunction) => Promise<void>;
}

export function createUploadsRouter(options: UploadsRouterOptions): Router {
  const { storage, requireAuth, rateLimitMiddleware } = options;
  const router = Router();

  router.use((req, res, next) => {
    void requireAuth(req, res, next);
  });

  if (rateLimitMiddleware) {
    router.use((req, res, next) => {
      void rateLimitMiddleware(req, res, next);
    });
  }

  router.post('/sign', async (req, res, next) => {
    try {
      const requestId = typeof req.id === 'string' ? req.id : 'unknown';
      const user = req.currentUser;
      if (!user) {
        next(new AppError(401, 'UNAUTHORIZED', 'Please sign in to continue'));
        return;
      }

      const parsed = uploadSignSchema.parse(req.body);
      const docId = new Types.ObjectId();
      const signed = storage.signUpload({
        uploadId: String(docId),
        ownerId: user.id,
        purpose: parsed.purpose,
      });

      await UploadModel.create({
        _id: docId,
        ownerId: user.id,
        publicId: signed.publicId,
        url: null,
        mimeType: parsed.mimeType,
        bytes: parsed.bytes,
        width: 0,
        height: 0,
        purpose: parsed.purpose,
        status: 'pending',
        listingId: null,
        expiresAt: new Date(Date.now() + PENDING_TTL_MS),
        purgedAt: null,
      });

      const payload: ApiSuccess<UploadSignResponseDTO> = {
        ok: true,
        data: signed,
        requestId,
      };
      res.status(201).json(payload);
    } catch (err) {
      next(err);
    }
  });

  router.post('/confirm', async (req, res, next) => {
    try {
      const requestId = typeof req.id === 'string' ? req.id : 'unknown';
      const user = req.currentUser;
      if (!user) {
        next(new AppError(401, 'UNAUTHORIZED', 'Please sign in to continue'));
        return;
      }

      const { uploadId } = uploadConfirmSchema.parse(req.body);
      if (!Types.ObjectId.isValid(uploadId)) {
        next(new AppError(400, 'INVALID_ID', 'Invalid upload identifier'));
        return;
      }

      const uploadDoc = await UploadModel.findOne({ _id: uploadId, status: { $ne: 'deleted' } });
      if (!uploadDoc) {
        next(new AppError(404, 'UPLOAD_NOT_FOUND', 'Upload record not found'));
        return;
      }
      // Strict ownership check
      if (uploadDoc.ownerId !== user.id) {
        next(new AppError(403, 'FORBIDDEN', 'You do not own this upload'));
        return;
      }

      const verified = await storage.verifyAsset(uploadDoc.publicId);
      uploadDoc.url = verified.url;
      uploadDoc.mimeType = verified.mimeType;
      uploadDoc.bytes = verified.bytes;
      uploadDoc.width = verified.width;
      uploadDoc.height = verified.height;
      await uploadDoc.save();

      const dto: UploadRecordDTO = {
        id: String(uploadDoc._id),
        publicId: uploadDoc.publicId,
        url: verified.url,
        mimeType: verified.mimeType,
        bytes: verified.bytes,
        width: verified.width,
        height: verified.height,
        status: uploadDoc.status,
      };

      const payload: ApiSuccess<UploadRecordDTO> = {
        ok: true,
        data: dto,
        requestId,
      };
      res.status(200).json(payload);
    } catch (err) {
      next(err);
    }
  });

  // Only unattached (pending) uploads may be deleted directly.
  // Attached photos must be removed through listing edit so no listing keeps a broken URL.
  router.delete('/:uploadId', async (req, res, next) => {
    try {
      const requestId = typeof req.id === 'string' ? req.id : 'unknown';
      const user = req.currentUser;
      if (!user) {
        next(new AppError(401, 'UNAUTHORIZED', 'Please sign in to continue'));
        return;
      }

      const uploadId = String(req.params.uploadId ?? '');
      if (!Types.ObjectId.isValid(uploadId)) {
        next(new AppError(400, 'INVALID_ID', 'Invalid upload identifier'));
        return;
      }

      // Atomic conditional transition: only owner's unattached pending upload can be deleted
      const claimed = await UploadModel.findOneAndUpdate(
        {
          _id: uploadId,
          ownerId: user.id,
          status: 'pending',
          listingId: null,
        },
        {
          $set: {
            status: 'deleted',
            expiresAt: null,
            purgedAt: null,
          },
        },
        { returnDocument: 'after' },
      );

      if (!claimed) {
        const existing = await UploadModel.findById(uploadId, {
          ownerId: 1,
          status: 1,
          listingId: 1,
        });
        if (!existing || existing.status === 'deleted') {
          next(new AppError(404, 'UPLOAD_NOT_FOUND', 'Upload not found'));
          return;
        }
        if (existing.ownerId !== user.id) {
          next(new AppError(403, 'FORBIDDEN', 'You do not own this upload'));
          return;
        }
        if (existing.status === 'attached' || existing.listingId !== null) {
          next(
            new AppError(
              409,
              'UPLOAD_ATTACHED',
              'Cannot delete a photo attached to a listing. Remove it by editing the listing instead.',
            ),
          );
          return;
        }
        next(new AppError(409, 'UPLOAD_CONFLICT', 'Upload cannot be deleted right now'));
        return;
      }

      // Best-effort inline destroy; if it fails, purgedAt remains null and the BullMQ cleanup worker retries.
      try {
        await storage.deleteAsset(claimed.publicId);
        await UploadModel.updateOne({ _id: claimed._id }, { $set: { purgedAt: new Date() } });
      } catch {
        // Leave purgedAt: null so background cleanup retries destroy
      }

      const payload: ApiSuccess<{ deleted: true }> = {
        ok: true,
        data: { deleted: true },
        requestId,
      };
      res.status(200).json(payload);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
