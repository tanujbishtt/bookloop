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
const PENDING_TTL_MS = 24 * 60 * 60 * 1000;

function isDuplicateKeyError(err: unknown): boolean {
  return (
    err !== null &&
    typeof err === 'object' &&
    'code' in err &&
    (err as { code?: unknown }).code === 11000
  );
}

/**
 * Releases uploads claimed by this request if a later claim or listing write fails.
 * Only rolls back uploads that were newly transitioned from pending -> attached.
 */
async function releaseClaimedUploads(
  ownerId: string,
  listingId: string,
  uploadIds: readonly string[],
): Promise<void> {
  if (uploadIds.length === 0) return;
  await UploadModel.updateMany(
    {
      _id: { $in: uploadIds.map((id) => new Types.ObjectId(id)) },
      ownerId,
      listingId,
      status: 'attached',
    },
    {
      $set: {
        status: 'pending',
        listingId: null,
        expiresAt: new Date(Date.now() + PENDING_TTL_MS),
      },
    },
  );
}

/**
 * Atomically claims uploadIds for a listing so two parallel requests can NEVER attach the same upload.
 */
async function claimVerifiedPhotos(
  ownerId: string,
  uploadIds: readonly string[],
  title: string,
  targetListingId: string,
  existingListingId?: string,
): Promise<{ photos: ListingPhotoSubdoc[]; newlyClaimedIds: string[] }> {
  if (uploadIds.length === 0) {
    return { photos: [], newlyClaimedIds: [] };
  }

  const uniqueIds = [...new Set(uploadIds)];
  if (uniqueIds.length !== uploadIds.length) {
    throw new AppError(400, 'DUPLICATE_UPLOADS', 'Duplicate upload IDs are not allowed');
  }

  for (const id of uniqueIds) {
    if (!Types.ObjectId.isValid(id)) {
      throw new AppError(400, 'INVALID_UPLOAD_ID', 'One or more photo IDs are invalid');
    }
  }

  const claimedDocs = [];
  const newlyClaimedIds: string[] = [];

  try {
    for (const id of uniqueIds) {
      // First try claiming an unattached pending upload owned by this user
      const claimedPending = await UploadModel.findOneAndUpdate(
        {
          _id: new Types.ObjectId(id),
          ownerId,
          purpose: 'listing',
          status: 'pending',
          url: { $ne: null },
        },
        {
          $set: {
            status: 'attached',
            listingId: targetListingId,
            expiresAt: null,
          },
        },
        { returnDocument: 'after' },
      );

      if (claimedPending) {
        claimedDocs.push(claimedPending);
        newlyClaimedIds.push(id);
        continue;
      }

      // If editing an existing listing, allow uploads already attached to that exact listing
      if (existingListingId) {
        const alreadyMine = await UploadModel.findOne({
          _id: new Types.ObjectId(id),
          ownerId,
          purpose: 'listing',
          status: 'attached',
          listingId: existingListingId,
          url: { $ne: null },
        });
        if (alreadyMine) {
          claimedDocs.push(alreadyMine);
          continue;
        }
      }

      // Diagnose the exact reason the atomic claim failed
      const existing = await UploadModel.findById(id, {
        ownerId: 1,
        purpose: 1,
        status: 1,
        url: 1,
        listingId: 1,
      });

      if (!existing || existing.status === 'deleted') {
        throw new AppError(400, 'UPLOAD_NOT_FOUND', 'One or more attached photos were not found');
      }
      if (existing.ownerId !== ownerId) {
        throw new AppError(403, 'FORBIDDEN', 'You can only attach photos you uploaded');
      }
      if (existing.purpose !== 'listing') {
        throw new AppError(
          400,
          'INVALID_UPLOAD_PURPOSE',
          'Upload cannot be used as a listing photo',
        );
      }
      if (!existing.url) {
        throw new AppError(
          400,
          'UPLOAD_NOT_CONFIRMED',
          'Confirm photo uploads before saving listing',
        );
      }
      throw new AppError(
        409,
        'UPLOAD_ALREADY_USED',
        'Photo is already attached to another listing',
      );
    }
  } catch (err) {
    await releaseClaimedUploads(ownerId, targetListingId, newlyClaimedIds);
    throw err;
  }

  const photos = claimedDocs.map((doc, index) => ({
    uploadId: String(doc._id),
    publicId: doc.publicId,
    url: doc.url!,
    width: doc.width,
    height: doc.height,
    alt: `${title} — photo ${index + 1}`.slice(0, 180),
    order: index,
  }));

  return { photos, newlyClaimedIds };
}

async function hydrateForViewer(
  db: Db,
  docs: ListingDoc[],
  viewerId: string | undefined,
): Promise<PublicListingDTO[] | AuthListingDTO[]> {
  if (!viewerId) {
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

async function diagnoseListingMutationFailure(
  id: string,
  userId: string,
  action: 'edit' | 'delete',
): Promise<AppError> {
  const existing = await ListingModel.findOne(
    { _id: id, deletedAt: null },
    { sellerId: 1, status: 1 },
  );
  if (!existing) {
    return new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');
  }
  if (existing.sellerId !== userId) {
    return new AppError(403, 'FORBIDDEN', `You can only ${action} your own listings`);
  }
  if (existing.status === 'reserved') {
    return new AppError(
      409,
      'LISTING_RESERVED',
      action === 'delete'
        ? 'Cancel the accepted request before deleting this listing.'
        : 'Cancel the accepted request before changing price or listing type.',
    );
  }
  if (
    existing.status === 'sold' ||
    existing.status === 'exchanged' ||
    existing.status === 'removed'
  ) {
    return new AppError(
      409,
      'LISTING_CLOSED',
      action === 'delete'
        ? 'Completed listings cannot be deleted to preserve exchange history.'
        : 'Closed listings cannot be edited',
    );
  }
  return new AppError(409, 'LISTING_CONFLICT', 'Listing could not be updated. Please retry.');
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

  // Create listing (atomic Idempotency-Key claim + atomic upload claim with rollback on failure)
  router.post(
    '/',
    (req, res, next) => void requireAuth(req, res, next),
    async (req, res, next) => {
      const user = req.currentUser!;
      const idempotencyKey =
        typeof req.headers['idempotency-key'] === 'string'
          ? req.headers['idempotency-key'].trim()
          : '';
      const routeKey = 'POST:/api/v1/listings';
      let idempotencyClaimed = false;
      let newlyClaimedUploadIds: string[] = [];
      const listingId = new Types.ObjectId();

      try {
        const requestId = typeof req.id === 'string' ? req.id : 'unknown';

        // 1. Validate request before claiming idempotency so malformed payloads don't stick
        const parsed = createListingSchema.parse(req.body);

        // 2. Atomically claim idempotency key FIRST before any side effect
        if (idempotencyKey) {
          try {
            await IdempotencyKeyModel.create({
              key: idempotencyKey,
              userId: user.id,
              route: routeKey,
              state: 'in_progress',
              statusCode: null,
              responseBody: null,
              expiresAt: new Date(Date.now() + IDEMPOTENCY_TTL_MS),
            });
            idempotencyClaimed = true;
          } catch (err) {
            if (!isDuplicateKeyError(err)) throw err;

            const existing = await IdempotencyKeyModel.findOne({
              key: idempotencyKey,
              userId: user.id,
              route: routeKey,
            });
            if (existing?.state === 'completed' && existing.statusCode && existing.responseBody) {
              res.status(existing.statusCode).json(existing.responseBody);
              return;
            }
            res.setHeader('Retry-After', '1');
            next(
              new AppError(
                409,
                'IDEMPOTENCY_IN_PROGRESS',
                'A request with this Idempotency-Key is already being processed. Please retry shortly.',
              ),
            );
            return;
          }
        }

        // 3. Atomically claim uploads for this listing (prevents parallel double-attach)
        const claimed = await claimVerifiedPhotos(
          user.id,
          parsed.uploadIds,
          parsed.title,
          String(listingId),
        );
        newlyClaimedUploadIds = claimed.newlyClaimedIds;

        // 4. Create listing document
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
          photos: claimed.photos,
          status: 'available',
          reservedByRequestId: null,
          aiPriceAssessment: {
            llmStatus: parsed.publicationYear ? 'pending' : 'skipped',
          },
        });

        await cache.invalidateAll();

        const [dto] = (await hydrateForViewer(db, [doc], user.id)) as AuthListingDTO[];
        const responseBody: ApiSuccess<AuthListingDTO> = {
          ok: true,
          data: dto!,
          requestId,
        };

        // 5. Mark idempotency claim completed so future retries replay cleanly
        if (idempotencyKey && idempotencyClaimed) {
          await IdempotencyKeyModel.updateOne(
            { key: idempotencyKey, userId: user.id, route: routeKey },
            {
              $set: {
                state: 'completed',
                statusCode: 201,
                responseBody: responseBody as unknown as Record<string, unknown>,
              },
            },
          );
          idempotencyClaimed = false;
        }

        res.status(201).json(responseBody);
      } catch (err) {
        // Release claimed uploads and delete in-progress idempotency key on any failure
        if (newlyClaimedUploadIds.length > 0) {
          await releaseClaimedUploads(user.id, String(listingId), newlyClaimedUploadIds).catch(
            () => undefined,
          );
        }
        if (idempotencyKey && idempotencyClaimed) {
          await IdempotencyKeyModel.deleteOne({
            key: idempotencyKey,
            userId: user.id,
            route: routeKey,
            state: 'in_progress',
          }).catch(() => undefined);
        }
        next(err);
      }
    },
  );

  // Edit listing (conditional atomic update enforcing ownership & reserved lock)
  router.patch(
    '/:id',
    (req, res, next) => void requireAuth(req, res, next),
    async (req, res, next) => {
      const user = req.currentUser!;
      const id = String(req.params.id ?? '');
      let newlyClaimedUploadIds: string[] = [];

      try {
        const requestId = typeof req.id === 'string' ? req.id : 'unknown';
        if (!Types.ObjectId.isValid(id)) {
          next(new AppError(400, 'INVALID_ID', 'Invalid listing identifier'));
          return;
        }

        const parsed = updateListingSchema.parse(req.body);

        // Pre-check ownership & closed state before claiming any new uploads
        const current = await ListingModel.findOne(
          { _id: id, deletedAt: null },
          { sellerId: 1, status: 1, title: 1, photos: 1 },
        );
        if (!current) {
          next(new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found'));
          return;
        }
        if (current.sellerId !== user.id) {
          next(new AppError(403, 'FORBIDDEN', 'You can only edit your own listings'));
          return;
        }

        const touchesPriceOrType =
          parsed.originalPricePaise !== undefined ||
          parsed.askingPricePaise !== undefined ||
          parsed.type !== undefined;

        const updateSet: Record<string, unknown> = { updatedAt: new Date() };
        if (parsed.title !== undefined) updateSet.title = parsed.title;
        if (parsed.author !== undefined) updateSet.author = parsed.author;
        if (parsed.isbn !== undefined) updateSet.isbn = parsed.isbn || null;
        if (parsed.edition !== undefined) updateSet.edition = parsed.edition || null;
        if (parsed.subject !== undefined) updateSet.subject = parsed.subject;
        if (parsed.description !== undefined) updateSet.description = parsed.description;
        if (parsed.condition !== undefined) updateSet.condition = parsed.condition;
        if (parsed.publicationYear !== undefined) {
          updateSet.publicationYear = parsed.publicationYear;
          if (!parsed.publicationYear) {
            updateSet['aiPriceAssessment.llmStatus'] = 'skipped';
          }
        }
        if (parsed.originalPricePaise !== undefined) {
          updateSet.originalPricePaise = parsed.originalPricePaise;
        }
        if (parsed.askingPricePaise !== undefined) {
          updateSet.askingPricePaise = parsed.askingPricePaise;
        }
        if (parsed.type !== undefined) updateSet.type = parsed.type;
        if (parsed.exchangePreferences !== undefined) {
          updateSet.exchangePreferences = parsed.exchangePreferences || null;
        }
        if (parsed.meetupArea !== undefined) updateSet.meetupArea = parsed.meetupArea || null;

        let removedUploadIds: string[] = [];
        if (parsed.uploadIds !== undefined) {
          const claimed = await claimVerifiedPhotos(
            user.id,
            parsed.uploadIds,
            parsed.title ?? current.title,
            id,
            id,
          );
          newlyClaimedUploadIds = claimed.newlyClaimedIds;
          const nextSet = new Set(parsed.uploadIds);
          removedUploadIds = current.photos
            .map((p) => p.uploadId)
            .filter((oldId) => !nextSet.has(oldId));
          updateSet.photos = claimed.photos;
        }

        // Atomic conditional update: status check happens in the MongoDB write itself!
        const updateFilter: Record<string, unknown> = {
          _id: id,
          sellerId: user.id,
          deletedAt: null,
          status: touchesPriceOrType ? 'available' : { $in: ['available', 'reserved'] },
        };

        const updated = await ListingModel.findOneAndUpdate(
          updateFilter,
          { $set: updateSet },
          { returnDocument: 'after' },
        );

        if (!updated) {
          if (newlyClaimedUploadIds.length > 0) {
            await releaseClaimedUploads(user.id, id, newlyClaimedUploadIds);
            newlyClaimedUploadIds = [];
          }
          next(await diagnoseListingMutationFailure(id, user.id, 'edit'));
          return;
        }

        if (removedUploadIds.length > 0) {
          await UploadModel.updateMany(
            {
              _id: { $in: removedUploadIds.map((uid) => new Types.ObjectId(uid)) },
              ownerId: user.id,
              listingId: id,
            },
            {
              $set: {
                status: 'pending',
                listingId: null,
                expiresAt: new Date(Date.now() + PENDING_TTL_MS),
              },
            },
          );
        }

        await cache.invalidateAll();

        const [dto] = (await hydrateForViewer(db, [updated], user.id)) as AuthListingDTO[];
        const payload: ApiSuccess<AuthListingDTO> = { ok: true, data: dto!, requestId };
        res.status(200).json(payload);
      } catch (err) {
        if (newlyClaimedUploadIds.length > 0) {
          await releaseClaimedUploads(user.id, id, newlyClaimedUploadIds).catch(() => undefined);
        }
        next(err);
      }
    },
  );

  // Soft-delete listing (conditional atomic update: only owner's available listing)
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

        const removed = await ListingModel.findOneAndUpdate(
          {
            _id: id,
            sellerId: user.id,
            deletedAt: null,
            status: 'available',
          },
          {
            $set: {
              status: 'removed',
              deletedAt: new Date(),
            },
          },
          { returnDocument: 'after' },
        );

        if (!removed) {
          next(await diagnoseListingMutationFailure(id, user.id, 'delete'));
          return;
        }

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
