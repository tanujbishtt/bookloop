import { Types, type PipelineStage } from 'mongoose';
import type { ListingSearchQuery } from '@bookloop/shared';
import { ListingModel, type ListingDoc } from '../../models/listing.js';
import { decodeCursor, encodeCursor } from '../../lib/cursor.js';

export interface SearchPageResult {
  items: ListingDoc[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface ListingSearchRepository {
  search(query: ListingSearchQuery): Promise<SearchPageResult>;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Pure Atlas Search aggregation pipeline builder (unit-tested in CI without Atlas).
 * Expects Atlas Search index named "listings_search" (see docs/PLAN.md).
 */
export function buildAtlasSearchPipeline(
  query: ListingSearchQuery,
  indexName = 'listings_search',
): PipelineStage[] {
  const filterClauses: Record<string, unknown>[] = [
    { equals: { path: 'status', value: query.status ?? 'available' } },
  ];

  if (query.subject) {
    filterClauses.push({ equals: { path: 'subject', value: query.subject } });
  }
  if (query.type) {
    filterClauses.push({ equals: { path: 'type', value: query.type } });
  }
  if (query.condition) {
    filterClauses.push({ equals: { path: 'condition', value: query.condition } });
  }
  if (query.minPricePaise !== undefined || query.maxPricePaise !== undefined) {
    filterClauses.push({
      range: {
        path: 'askingPricePaise',
        ...(query.minPricePaise !== undefined ? { gte: query.minPricePaise } : {}),
        ...(query.maxPricePaise !== undefined ? { lte: query.maxPricePaise } : {}),
      },
    });
  }

  const mustClauses: Record<string, unknown>[] = [];
  if (query.q && query.q.trim().length > 0) {
    const term = query.q.trim();
    mustClauses.push({
      compound: {
        should: [
          {
            text: {
              query: term,
              path: ['title', 'author', 'subject', 'description'],
              fuzzy: { maxEdits: 1, prefixLength: 1 },
            },
          },
          {
            equals: {
              path: 'isbn',
              value: term.replace(/[\s-]/g, '').toUpperCase(),
            },
          },
        ],
        minimumShouldMatch: 1,
      },
    });
  }

  const stages: PipelineStage[] = [
    {
      $search: {
        index: indexName,
        compound: {
          filter: filterClauses,
          ...(mustClauses.length > 0 ? { must: mustClauses } : {}),
        },
      },
    } as PipelineStage,
    {
      $match: { deletedAt: null },
    },
  ];

  if (query.sort === 'price_asc') {
    stages.push({ $sort: { askingPricePaise: 1, _id: 1 } });
  } else if (query.sort === 'price_desc') {
    stages.push({ $sort: { askingPricePaise: -1, _id: -1 } });
  } else if (query.sort === 'relevance' && query.q) {
    stages.push({
      $addFields: { searchScore: { $meta: 'searchScore' } },
    } as PipelineStage);
    stages.push({ $sort: { searchScore: -1, _id: -1 } } as PipelineStage);
  } else {
    stages.push({ $sort: { createdAt: -1, _id: -1 } });
  }

  if (query.cursor) {
    const decoded = decodeCursor(query.cursor);
    const cursorId = new Types.ObjectId(decoded.id);
    if (query.sort === 'price_asc' && typeof decoded.v === 'number') {
      stages.push({
        $match: {
          $or: [
            { askingPricePaise: { $gt: decoded.v } },
            { askingPricePaise: decoded.v, _id: { $gt: cursorId } },
          ],
        },
      });
    } else if (query.sort === 'price_desc' && typeof decoded.v === 'number') {
      stages.push({
        $match: {
          $or: [
            { askingPricePaise: { $lt: decoded.v } },
            { askingPricePaise: decoded.v, _id: { $lt: cursorId } },
          ],
        },
      });
    } else if (typeof decoded.v === 'string') {
      const cursorDate = new Date(decoded.v);
      stages.push({
        $match: {
          $or: [
            { createdAt: { $lt: cursorDate } },
            { createdAt: cursorDate, _id: { $lt: cursorId } },
          ],
        },
      });
    }
  }

  stages.push({ $limit: query.limit + 1 });
  return stages;
}

function buildNextCursor(doc: ListingDoc, sort: ListingSearchQuery['sort']): string {
  const id = String(doc._id);
  if (sort === 'price_asc' || sort === 'price_desc') {
    return encodeCursor({ id, v: doc.askingPricePaise });
  }
  return encodeCursor({ id, v: doc.createdAt.toISOString() });
}

export class AtlasListingSearch implements ListingSearchRepository {
  public async search(query: ListingSearchQuery): Promise<SearchPageResult> {
    const pipeline = buildAtlasSearchPipeline(query);
    const docs = (await ListingModel.aggregate(pipeline)) as ListingDoc[];
    const hasMore = docs.length > query.limit;
    const items = hasMore ? docs.slice(0, query.limit) : docs;
    const last = items[items.length - 1];
    return {
      items,
      hasMore,
      nextCursor: hasMore && last ? buildNextCursor(last, query.sort) : null,
    };
  }
}

/**
 * Fallback search for local dev & CI (mongodb-memory-server does not support $search).
 * Blocked in production startup by config/env.ts.
 */
export class RegexFallbackListingSearch implements ListingSearchRepository {
  public async search(query: ListingSearchQuery): Promise<SearchPageResult> {
    const filter: Record<string, unknown> = {
      deletedAt: null,
      status: query.status ?? 'available',
    };

    if (query.subject) filter.subject = query.subject;
    if (query.type) filter.type = query.type;
    if (query.condition) filter.condition = query.condition;

    if (query.minPricePaise !== undefined || query.maxPricePaise !== undefined) {
      const priceCond: Record<string, number> = {};
      if (query.minPricePaise !== undefined) priceCond.$gte = query.minPricePaise;
      if (query.maxPricePaise !== undefined) priceCond.$lte = query.maxPricePaise;
      filter.askingPricePaise = priceCond;
    }

    if (query.q && query.q.trim().length > 0) {
      const safe = escapeRegex(query.q.trim());
      const rx = new RegExp(safe, 'i');
      const isbnClean = escapeRegex(query.q.trim().replace(/[\s-]/g, '').toUpperCase());
      filter.$or = [
        { title: rx },
        { author: rx },
        { subject: rx },
        { description: rx },
        { isbn: new RegExp(`^${isbnClean}$`, 'i') },
      ];
    }

    if (query.cursor) {
      const decoded = decodeCursor(query.cursor);
      const cursorId = new Types.ObjectId(decoded.id);
      const cursorClause =
        query.sort === 'price_asc' && typeof decoded.v === 'number'
          ? {
              $or: [
                { askingPricePaise: { $gt: decoded.v } },
                { askingPricePaise: decoded.v, _id: { $gt: cursorId } },
              ],
            }
          : query.sort === 'price_desc' && typeof decoded.v === 'number'
            ? {
                $or: [
                  { askingPricePaise: { $lt: decoded.v } },
                  { askingPricePaise: decoded.v, _id: { $lt: cursorId } },
                ],
              }
            : {
                $or: [
                  { createdAt: { $lt: new Date(String(decoded.v)) } },
                  { createdAt: new Date(String(decoded.v)), _id: { $lt: cursorId } },
                ],
              };
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, cursorClause];
        delete filter.$or;
      } else {
        Object.assign(filter, cursorClause);
      }
    }

    const sortObj: Record<string, 1 | -1> =
      query.sort === 'price_asc'
        ? { askingPricePaise: 1, _id: 1 }
        : query.sort === 'price_desc'
          ? { askingPricePaise: -1, _id: -1 }
          : { createdAt: -1, _id: -1 };

    const docs = await ListingModel.find(filter)
      .sort(sortObj)
      .limit(query.limit + 1)
      .exec();

    const hasMore = docs.length > query.limit;
    const items = hasMore ? docs.slice(0, query.limit) : docs;
    const last = items[items.length - 1];

    return {
      items,
      hasMore,
      nextCursor: hasMore && last ? buildNextCursor(last, query.sort) : null,
    };
  }
}

export function createListingSearchRepository(
  backend: 'atlas' | 'fallback',
): ListingSearchRepository {
  return backend === 'atlas' ? new AtlasListingSearch() : new RegexFallbackListingSearch();
}
