import type { Logger } from 'pino';
import { UploadModel } from '../../models/upload.js';
import type { ImageStorageProvider } from './cloudinary.js';

export const UPLOAD_CLEANUP_QUEUE_NAME = 'upload-cleanup';

export interface CleanupSummary {
  scanned: number;
  purged: number;
  failed: number;
}

/**
 * Deletes expired unattached pending uploads AND deleted uploads not yet purged from storage
 * (including uploads marked deleted by account deletion or failed inline deletes).
 */
export async function runUploadCleanup(
  storage: ImageStorageProvider,
  logger: Logger,
  options?: { now?: Date; batchSize?: number },
): Promise<CleanupSummary> {
  const now = options?.now ?? new Date();
  const batchSize = options?.batchSize ?? 100;

  const candidates = await UploadModel.find({
    $or: [
      { status: 'pending', expiresAt: { $ne: null, $lte: now } },
      { status: 'deleted', purgedAt: null },
    ],
  })
    .sort({ updatedAt: 1 })
    .limit(batchSize)
    .exec();

  let purged = 0;
  let failed = 0;

  for (const doc of candidates) {
    // Atomically flip expired pending -> deleted first so a racing listing-create cannot attach it
    if (doc.status === 'pending') {
      const claimed = await UploadModel.findOneAndUpdate(
        { _id: doc._id, status: 'pending', expiresAt: { $ne: null, $lte: now } },
        { $set: { status: 'deleted', expiresAt: null } },
        { returnDocument: 'after' },
      );
      if (!claimed) {
        continue;
      }
    }

    try {
      await storage.deleteAsset(doc.publicId);
      await UploadModel.updateOne(
        { _id: doc._id },
        { $set: { status: 'deleted', expiresAt: null, purgedAt: new Date() } },
      );
      purged += 1;
    } catch (err) {
      failed += 1;
      logger.error(
        { uploadId: String(doc._id), err: err instanceof Error ? err.message : String(err) },
        'Failed to purge upload asset from storage (will retry on next run)',
      );
    }
  }

  return { scanned: candidates.length, purged, failed };
}
