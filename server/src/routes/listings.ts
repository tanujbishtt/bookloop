import { Router, type NextFunction, type Request, type Response } from 'express';
import { Types } from 'mongoose';
import type { Db } from 'mongodb';
import {
  createListingSchema,
  cursorQuerySchema,
  listingSearchQuerySchema,
  updateListingSchema,
  type ApiSuccess,
  type AuthListingDTO,
  type CursorPage,
  type PublicListingDTO,
} from '@bookloop/shared';
import { ListingModel, type ListingDoc, type ListingPhotoSubdoc } from '../models/listing.js';
import { UploadModel } from '../models/upload.js';
import { SavedListingModel } from '../models/saved-listing.js';
import { IdempotencyKeyModel } from '../models/idempotency-key.js';
import type { ListingSearchRepository } from '../services/search/listing-search.js';
import type { ListingCache } from '../services/cache/listing-cache.js';
import {
  loadPublicUsersMap,
  toAuthListingDTO,
  toPublicListingDTO,
} from '../services/listings/dto.js';
import { decodeCursor, encodeCursor } from '../lib/cursor.js';
import { AppError } from '../lib/errors.js';

export interface ListingsRouterOptions {
  db: Db;
  searchRepo: ListingSearchRepository;
  cache: ListingCache;
  requireAuth: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  optionalAuth: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  searchRateLimit?: (req: Request, res: Response, next: NextFunction) => Promise<void>;
}

const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

async function resolveVerifiedPhotos(
  ownerId: string,
  uploadIds: readonly string[],
  title: string,
  existingListingId?: string,
): Promise<ListingPhotoSubdoc[]> {
  if (uploadIds.length === 0) return [];

  const uniqueIds = [...new Set(uploadIds)];
  if (uniqueIds.length !== uploadIds.length) {
    throw new AppError(400, 'DUPLICATE_UPLOADS', 'Duplicate upload IDs are not allowed');
  }

  for (const id of uniqueIds) {
    if (!Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'INVALID_UPLOAD_ID', 'One or more photo IDs are invalid');
    }
  }

  const uploads = await UploadModel.find({
    _id: { $in: uniqueIds.map((id) => new Types.ObjectId(id)) },
    status: { $ne: 'deleted' },
  });

  if (uploads.length !== uniqueIds.length) {
    throw new AppError(400, 'UPLOAD_NOT_FOUND', 'One or more attached photos were not found');
  }

  const byId = new Map(uploads.map((u) => [String(u._id), u]));

  return uniqueIds.map((id, index) => {
    const doc = byId.get(id)!;
    if (doc.ownerId !== ownerId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only attach photos you uploaded');
    }
    if (doc.purpose !== 'listing') {
      throw new AppError(400, 'INVALID_UPLOAD_PURPOSE', 'Upload cannot be used as a listing photo');
    }
    if (!doc.url) {
      throw new AppError(
        400,
        'UPLOAD_NOT_CONFIRMED',
        'Confirm photo uploads before saving listing',
      );
    }
    const attachedToOther =
      doc.status === 'attached' && doc.listingId && doc.listingId !== existingListingId;
    if (attachedToOther) {
      throw new AppError(
        409,
        'UPLOAD_ALREADY_USED',
        'Photo is already attached to another listing',
      );
    }

    return {
      uploadId: id,
      publicId: doc.publicId,
      url: doc.url,
      width: doc.width,
      height: doc.height,
      alt: `${title} — photo ${index + 1}`.slice(0, 180),
      order: index,
    };
  });
}

async function hydrateForViewer(
  db: Db,
  docs: ListingDoc[],
  viewerId: string | undefined,
): Promise<PublicListingDTO[] | AuthListingDTO[]> {
  if (!viewerId) {
    // STRICT server-side omission of seller profile & meetupArea for logged-out visitors
    return docs.map((doc) => toPublicListingDTO(doc));
  }

  const listingIds = docs.map((d) => String(d._id));
  const [sellersMap, savedDocs] = await Promise.all([
    loadPublicUsersMap(
      db,
      docs.map((d) => d.sellerId),
    ),
    SavedListingModel.find({ userId: viewerId, listingId: { $in: listingIds } }, { listingId: 1 }),
  ]);
  const savedSet = new Set(savedDocs.map((s) => s.listingId));

  return docs.map((doc) =>
    toAuthListingDTO(doc, {
      seller: sellersMap.get(doc.sellerId) ?? null,
      isSaved: savedSet.has(String(doc._id)),
      viewerId,
    }),
  );
}

export function createListingsRouter(options: ListingsRouterOptions): Router {
  const { db, searchRepo, cache, requireAuth, optionalAuth, searchRateLimit } = options;
  const router = Router();

  // Public popular listings (cached, strictly PublicListingDTO — no seller or meetupArea)
  router.get('/popular', async (req, res, next) => {
    try {
      const requestId = typeof req.id === 'string' ? req.id : 'unknown';
      const cached = await cache.get<PublicListingDTO[]>('popular', { limit: 12 });
      if (cached) {
        const payload: ApiSuccess<PublicListingDTO[]> = { ok: true, data: cached, requestId };
        res.status(200).json(payload);
        return;
      }

      const docs = await ListingModel.find({ status: 'available', deletedAt: null })
        .sort({ savedCount: -1, createdAt: -1, _id: -1 })
        .limit(12)
        .exec();

      const items = docs.map((d) => toPublicListingDTO(d));
      await cache.set('popular', { limit: 12 }, items, 60);

      const payload: ApiSuccess<PublicListingDTO[]> = { ok: true, data: items, requestId };
      res.status(200).json(payload);
    } catch (err) {
      next(err);
    }
  });

  // Seller's own listings (auth required)
  router.get(
    '/mine',
    (req, res, next) => void requireAuth(req, res, next),
    async (req, res, next) => {
      try {
        const requestId = typeof req.id === 'string' ? req.id : 'unknown';
        const user = req.currentUser!;
        const query = cursorQuerySchema.parse(req.query);

        const filter: Record<string, unknown> = { sellerId: user.id, deletedAt: null };
        if (query.cursor) {
          const decoded = decodeCursor(query.cursor);
          const cursorDate = new Date(String(decoded.v));
          const cursorId = new Types.ObjectId(decoded.id);
          filter.$or = [
            { createdAt: { $lt: cursorDate } },
            { createdAt: cursorDate, _id: { $lt: cursorId } },
          ];
        }

        const docs = await ListingModel.find(filter)
          .sort({ createdAt: -1, _id: -1 })
          .limit(query.limit + 1)
          .exec();

        const hasMore = docs.length > query.limit;
        const pageDocs = hasMore ? docs.slice(0, query.limit) : docs;
        const last = pageDocs[pageDocs.length - 1];
        const items = (await hydrateForViewer(db, pageDocs, user.id)) as AuthListingDTO[];

        const payload: ApiSuccess<CursorPage<AuthListingDTO>> = {
          ok: true,
          data: {
            items,
            hasMore,
            nextCursor:
              hasMore && last
                ? encodeCursor({ id: String(last._id), v: last.createdAt.toISOString() })
                : null,
          },
          requestId,
        };
        res.status(200).json(payload);
      } catch (err) {
        next(err);
      }
    },
  );

  // Saved listings (auth required)
  router.get(
    '/saved',
    (req, res, next) => void requireAuth(req, res, next),
    async (req, res, next) => {
      try {
        const requestId = typeof req.id === 'string' ? req.id : 'unknown';
        const user = req.currentUser!;
        const query = cursorQuerySchema.parse(req.query);

        const filter: Record<string, unknown> = { userId: user.id };
        if (query.cursor) {
          const decoded = decodeCursor(query.cursor);
          const cursorDate = new Date(String(decoded.v));
          const cursorId = new Types.ObjectId(decoded.id);
          filter.$or = [
            { createdAt: { $lt: cursorDate } },
            { createdAt: cursorDate, _id: { $lt: cursorId } },
          ];
        }

        const savedRows = await SavedListingModel.find(filter)
          .sort({ createdAt: -1, _id: -1 })
          .limit(query.limit + 1)
          .exec();

        const hasMore = savedRows.length > query.limit;
        const pageRows = hasMore ? savedRows.slice(0, query.limit) : savedRows;
        const ids = pageRows
          .map((r) => r.listingId)
          .filter((id) => Types.ObjectId.isValid(id))
          .map((id) => new Types.ObjectId(id));

        const docs = await ListingModel.find({ _id: { $in: ids }, deletedAt: null }).exec();
        const byId = new Map(docs.map((d) => [String(d._id), d]));
        const ordered = pageRows
          .map((r) => byId.get(r.listingId))
          .filter((d): d is NonNullable<typeof d> => Boolean(d));

        const items = (await hydrateForViewer(db, ordered, user.id)) as AuthListingDTO[];
        const last = pageRows[pageRows.length - 1];

        const payload: ApiSuccess<CursorPage<AuthListingDTO>> = {
          ok: true,
          data: {
            items,
            hasMore,
            nextCursor:
              hasMore && last
                ? encodeCursor({ id: String(last._id), v: last.createdAt.toISOString() })
                : null,
          },
          requestId,
        };
        res.status(200).json(payload);
      } catch (err) {
        next(err);
      }
    },
  );

  // Seller's active listings (LOGIN REQUIRED — seller profiles are login-gated)
  router.get(
    '/by-seller/:sellerId',
    (req, res, next) => void requireAuth(req, res, next),
    async (req, res, next) => {
      try {
        const requestId = typeof req.id === 'string' ? req.id : 'unknown';
        const user = req.currentUser!;
        const sellerId = String(req.params.sellerId ?? '');
        const query = cursorQuerySchema.parse(req.query);

        const filter: Record<string, unknown> = {
          sellerId,
          status: 'available',
          deletedAt: null,
        };
        if (query.cursor) {
          const decoded = decodeCursor(query.cursor);
          const cursorDate = new Date(String(decoded.v));
          const cursorId = new Types.ObjectId(decoded.id);
          filter.$or = [
            { createdAt: { $lt: cursorDate } },
            { createdAt: cursorDate, _id: { $lt: cursorId } },
          ];
        }

        const docs = await ListingModel.find(filter)
          .sort({ createdAt: -1, _id: -1 })
          .limit(query.limit + 1)
          .exec();

        const hasMore = docs.length > query.limit;
        const pageDocs = hasMore ? docs.slice(0, query.limit) : docs;
        const last = pageDocs[pageDocs.length - 1];
        const items = (await hydrateForViewer(db, pageDocs, user.id)) as AuthListingDTO[];

        const payload: ApiSuccess<CursorPage<AuthListingDTO>> = {
          ok: true,
          data: {
            items,
            hasMore,
            nextCursor:
              hasMore && last
                ? encodeCursor({ id: String(last._id), v: last.createdAt.toISOString() })
                : null,
          },
          requestId,
        };
        res.status(200).json(payload);
      } catch (err) {
        next(err);
      }
    },
  );

  // Browse / search listings (public — logged-out omits seller & meetupArea)
  router.get(
    '/',
    ...(searchRateLimit ? [searchRateLimit] : []),
    (req, res, next) => void optionalAuth(req, res, next),
    async (req, res, next) => {
      try {
        const requestId = typeof req.id === 'string' ? req.id : 'unknown';
        const query = listingSearchQuerySchema.parse(req.query);
        const viewerId = req.currentUser?.id;

        if (!viewerId) {
          const cached = await cache.get<CursorPage<PublicListingDTO>>('search', query);
          if (cached) {
            const payload: ApiSuccess<CursorPage<PublicListingDTO>> = {
              ok: true,
              data: cached,
              requestId,
            };
            res.status(200).json(payload);
            return;
          }
        }

        const result = await searchRepo.search(query);
        const items = await hydrateForViewer(db, result.items, viewerId);
        const page = {
          items,
          hasMore: result.hasMore,
          nextCursor: result.nextCursor,
        };

        if (!viewerId) {
          await cache.set('search', query, page, 45);
        }

        const payload: ApiSuccess<typeof page> = {
          ok: true,
          data: page,
          requestId,
        };
        res.status(200).json(payload);
      } catch (err) {
        next(err);
      }
    },
  );

  // Single listing detail (public — logged-out omits seller & meetupArea)
  router.get(
    '/:id',
    (req, res, next) => void optionalAuth(req, res, next),
    async (req, res, next) => {
      try {
        const requestId = typeof req.id === 'string' ? req.id : 'unknown';
        const id = String(req.params.id ?? '');
        if (!Types.ObjectId.isValid(id)) {
          next(new AppError(400, 'INVALID_ID', 'Invalid listing identifier'));
          return;
        }

        const doc = await ListingModel.findOne({ _id: id, deletedAt: null }).exec();
        if (!doc) {
          next(new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found'));
          return;
        }

        const [item] = await hydrateForViewer(db, [doc], req.currentUser?.id);
        const payload: ApiSuccess<PublicListingDTO | AuthListingDTO> = {
          ok: true,
          data: item!,
          requestId,
        };
        res.status(200).json(payload);
      } catch (err) {
        next(err);
      }
    },
  );

  // Create listing (auth required, supports Idempotency-Key)
  router.post(
    '/',
    (req, res, next) => void requireAuth(req, res, next),
    async (req, res, next) => {
      try {
        const requestId = typeof req.id === 'string' ? req.id : 'unknown';
        const user = req.currentUser!;
        const idempotencyKey =
          typeof req.headers['idempotency-key'] === 'string'
            ? req.headers['idempotency-key'].trim()
            : '';

        if (idempotencyKey) {
          const existing = await IdempotencyKeyModel.findOne({
            key: idempotencyKey,
            userId: user.id,
            route: 'POST:/api/v1/listings',
          });
          if (existing) {
            res.status(existing.statusCode).json(existing.responseBody);
            return;
          }
        }

        const parsed = createListingSchema.parse(req.body);
        const photos = await resolveVerifiedPhotos(user.id, parsed.uploadIds, parsed.title);

        const listingId = new Types.ObjectId();
        const doc = await ListingModel.create({
          _id: listingId,
          sellerId: user.id,
          title: parsed.title,
          author: parsed.author,
          isbn: parsed.isbn || null,
          edition: parsed.edition || null,
          subject: parsed.subject,
          description: parsed.description,
          condition: parsed.condition,
          publicationYear: parsed.publicationYear ?? null,
          originalPricePaise: parsed.originalPricePaise,
          askingPricePaise: parsed.askingPricePaise,
          type: parsed.type,
          exchangePreferences: parsed.exchangePreferences || null,
          meetupArea: parsed.meetupArea || null,
          photos,
          status: 'available',
          reservedByRequestId: null,
          aiPriceAssessment: {
            // Without publicationYear, price formula & LLM check are skipped per docs/PLAN.md
            llmStatus: parsed.publicationYear ? 'pending' : 'skipped',
          },
        });

        if (parsed.uploadIds.length > 0) {
          await UploadModel.updateMany(
            { _id: { $in: parsed.uploadIds.map((id) => new Types.ObjectId(id)) } },
            { $set: { status: 'attached', listingId: String(listingId), expiresAt: null } },
          );
        }

        await cache.invalidateAll();

        const [dto] = (await hydrateForViewer(db, [doc], user.id)) as AuthListingDTO[];
        const responseBody: ApiSuccess<AuthListingDTO> = {
          ok: true,
          data: dto!,
          requestId,
        };

        if (idempotencyKey) {
          await IdempotencyKeyModel.create({
            key: idempotencyKey,
            userId: user.id,
            route: 'POST:/api/v1/listings',
            statusCode: 201,
            responseBody: responseBody as unknown as Record<string, unknown>,
            expiresAt: new Date(Date.now() + IDEMPOTENCY_TTL_MS),
          }).catch(() => undefined);
        }

        res.status(201).json(responseBody);
      } catch (err) {
        next(err);
      }
    },
  );

  // Edit listing (owner only; blocks price & type edits while reserved)
  router.patch(
    '/:id',
    (req, res, next) => void requireAuth(req, res, next),
    async (req, res, next) => {
      try {
        const requestId = typeof req.id === 'string' ? req.id : 'unknown';
        const user = req.currentUser!;
        const id = String(req.params.id ?? '');
        if (!Types.ObjectId.isValid(id)) {
          next(new AppError(400, 'INVALID_ID', 'Invalid listing identifier'));
          return;
        }

        const doc = await ListingModel.findOne({ _id: id, deletedAt: null });
        if (!doc) {
          next(new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found'));
          return;
        }
        if (doc.sellerId !== user.id) {
          next(new AppError(403, 'FORBIDDEN', 'You can only edit your own listings'));
          return;
        }

        const parsed = updateListingSchema.parse(req.body);

        // Enforce reserved lock from docs/PLAN.md §3
        if (doc.status === 'reserved') {
          const touchesPriceOrType =
            (parsed.originalPricePaise !== undefined &&
              parsed.originalPricePaise !== doc.originalPricePaise) ||
            (parsed.askingPricePaise !== undefined &&
              parsed.askingPricePaise !== doc.askingPricePaise) ||
            (parsed.type !== undefined && parsed.type !== doc.type);
          if (touchesPriceOrType) {
            next(
              new AppError(
                409,
                'LISTING_RESERVED',
                'Cancel the accepted request before changing price or listing type.',
              ),
            );
            return;
          }
        }

        if (doc.status === 'sold' || doc.status === 'exchanged' || doc.status === 'removed') {
          next(new AppError(409, 'LISTING_CLOSED', 'Closed listings cannot be edited'));
          return;
        }

        if (parsed.title !== undefined) doc.title = parsed.title;
        if (parsed.author !== undefined) doc.author = parsed.author;
        if (parsed.isbn !== undefined) doc.isbn = parsed.isbn || null;
        if (parsed.edition !== undefined) doc.edition = parsed.edition || null;
        if (parsed.subject !== undefined) doc.subject = parsed.subject;
        if (parsed.description !== undefined) doc.description = parsed.description;
        if (parsed.condition !== undefined) doc.condition = parsed.condition;
        if (parsed.publicationYear !== undefined) {
          doc.publicationYear = parsed.publicationYear;
          if (!parsed.publicationYear) {
            doc.aiPriceAssessment.llmStatus = 'skipped';
          }
        }
        if (parsed.originalPricePaise !== undefined) {
          doc.originalPricePaise = parsed.originalPricePaise;
        }
        if (parsed.askingPricePaise !== undefined) doc.askingPricePaise = parsed.askingPricePaise;
        if (parsed.type !== undefined) doc.type = parsed.type;
        if (parsed.exchangePreferences !== undefined) {
          doc.exchangePreferences = parsed.exchangePreferences || null;
        }
        if (parsed.meetupArea !== undefined) doc.meetupArea = parsed.meetupArea || null;

        if (parsed.uploadIds !== undefined) {
          const nextPhotos = await resolveVerifiedPhotos(user.id, parsed.uploadIds, doc.title, id);
          const nextSet = new Set(parsed.uploadIds);
          const removedUploadIds = doc.photos
            .map((p) => p.uploadId)
            .filter((oldId) => !nextSet.has(oldId));

          doc.photos = nextPhotos;

          if (parsed.uploadIds.length > 0) {
            await UploadModel.updateMany(
              { _id: { $in: parsed.uploadIds.map((uid) => new Types.ObjectId(uid)) } },
              { $set: { status: 'attached', listingId: id, expiresAt: null } },
            );
          }
          if (removedUploadIds.length > 0) {
            await UploadModel.updateMany(
              {
                _id: { $in: removedUploadIds.map((uid) => new Types.ObjectId(uid)) },
                ownerId: user.id,
              },
              {
                $set: {
                  status: 'pending',
                  listingId: null,
                  expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
                },
              },
            );
          }
        }

        await doc.save();
        await cache.invalidateAll();

        const [dto] = (await hydrateForViewer(db, [doc], user.id)) as AuthListingDTO[];
        const payload: ApiSuccess<AuthListingDTO> = { ok: true, data: dto!, requestId };
        res.status(200).json(payload);
      } catch (err) {
        next(err);
      }
    },
  );

  // Soft-delete listing (owner only; blocked with 409 while reserved)
  router.delete(
    '/:id',
    (req, res, next) => void requireAuth(req, res, next),
    async (req, res, next) => {
      try {
        const requestId = typeof req.id === 'string' ? req.id : 'unknown';
        const user = req.currentUser!;
        const id = String(req.params.id ?? '');
        if (!Types.ObjectId.isValid(id)) {
          next(new AppError(400, 'INVALID_ID', 'Invalid listing identifier'));
          return;
        }

        const doc = await ListingModel.findOne({ _id: id, deletedAt: null });
        if (!doc) {
          next(new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found'));
          return;
        }
        if (doc.sellerId !== user.id) {
          next(new AppError(403, 'FORBIDDEN', 'You can only delete your own listings'));
          return;
        }
        if (doc.status === 'reserved') {
          next(
            new AppError(
              409,
              'LISTING_RESERVED',
              'Cancel the accepted request before deleting this listing.',
            ),
          );
          return;
        }
        if (doc.status === 'sold' || doc.status === 'exchanged') {
          next(
            new AppError(
              409,
              'LISTING_CLOSED',
              'Completed listings cannot be deleted to preserve exchange history.',
            ),
          );
          return;
        }

        doc.status = 'removed';
        doc.deletedAt = new Date();
        await doc.save();
        await cache.invalidateAll();

        const payload: ApiSuccess<{ deleted: true }> = {
          ok: true,
          data: { deleted: true },
          requestId,
        };
        res.status(200).json(payload);
      } catch (err) {
        next(err);
      }
    },
  );

  // Save / unsave bookmark
  router.post(
    '/:id/save',
    (req, res, next) => void requireAuth(req, res, next),
    async (req, res, next) => {
      try {
        const requestId = typeof req.id === 'string' ? req.id : 'unknown';
        const user = req.currentUser!;
        const id = String(req.params.id ?? '');
        if (!Types.ObjectId.isValid(id)) {
          next(new AppError(400, 'INVALID_ID', 'Invalid listing identifier'));
          return;
        }

        const exists = await ListingModel.exists({ _id: id, deletedAt: null });
        if (!exists) {
          next(new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found'));
          return;
        }

        const created = await SavedListingModel.updateOne(
          { userId: user.id, listingId: id },
          { $setOnInsert: { userId: user.id, listingId: id } },
          { upsert: true },
        );
        if (created.upsertedCount > 0) {
          await ListingModel.updateOne({ _id: id }, { $inc: { savedCount: 1 } });
          await cache.invalidateAll();
        }

        const payload: ApiSuccess<{ saved: true }> = {
          ok: true,
          data: { saved: true },
          requestId,
        };
        res.status(200).json(payload);
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete(
    '/:id/save',
    (req, res, next) => void requireAuth(req, res, next),
    async (req, res, next) => {
      try {
        const requestId = typeof req.id === 'string' ? req.id : 'unknown';
        const user = req.currentUser!;
        const id = String(req.params.id ?? '');
        if (!Types.ObjectId.isValid(id)) {
          next(new AppError(400, 'INVALID_ID', 'Invalid listing identifier'));
          return;
        }

        const removed = await SavedListingModel.deleteOne({ userId: user.id, listingId: id });
        if (removed.deletedCount > 0) {
          await ListingModel.updateOne(
            { _id: id, savedCount: { $gt: 0 } },
            { $inc: { savedCount: -1 } },
          );
          await cache.invalidateAll();
        }

        const payload: ApiSuccess<{ saved: false }> = {
          ok: true,
          data: { saved: false },
          requestId,
        };
        res.status(200).json(payload);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
