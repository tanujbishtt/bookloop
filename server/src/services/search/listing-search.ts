import { Types, type PipelineStage } from 'mongoose';
import type { ListingSearchQuery } from '@bookloop/shared';
import { ListingModel, type ListingDoc } from '../../models/listing.js';
import { decodeCursor, encodeCursor } from '../../lib/cursor.js';

export type SearchListingDoc = ListingDoc & { searchScore?: number };

export interface SearchPageResult {
  items: SearchListingDoc[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface ListingSearchRepository {
  search(query: ListingSearchQuery): Promise<SearchPageResult>;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isRelevanceSort(query: ListingSearchQuery): boolean {
  return query.sort === 'relevance' && Boolean(query.q && query.q.trim().length > 0);
}

/**
 * Pure Atlas Search aggregation pipeline builder (unit-tested in CI without Atlas).
 * Expects Atlas Search index named "listings_search" (docs/atlas-search/listings_search.json).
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

  const useRelevance = isRelevanceSort(query);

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

  if (useRelevance) {
    // Emit numeric searchScore before matching/sorting so cursor & sort use the exact same field.
    stages.push({
      $addFields: { searchScore: { $meta: 'searchScore' } },
    } as PipelineStage);
    if (query.cursor) {
      const decoded = decodeCursor(query.cursor);
      if (typeof decoded.v === 'number') {
        const cursorId = new Types.ObjectId(decoded.id);
        stages.push({
          $match: {
            $or: [
              { searchScore: { $lt: decoded.v } },
              { searchScore: decoded.v, _id: { $lt: cursorId } },
            ],
          },
        });
      }
    }
    stages.push({ $sort: { searchScore: -1, _id: -1 } } as PipelineStage);
  } else if (query.sort === 'price_asc') {
    if (query.cursor) {
      const decoded = decodeCursor(query.cursor);
      if (typeof decoded.v === 'number') {
        const cursorId = new Types.ObjectId(decoded.id);
        stages.push({
          $match: {
            $or: [
              { askingPricePaise: { $gt: decoded.v } },
              { askingPricePaise: decoded.v, _id: { $gt: cursorId } },
            ],
          },
        });
      }
    }
    stages.push({ $sort: { askingPricePaise: 1, _id: 1 } });
  } else if (query.sort === 'price_desc') {
    if (query.cursor) {
      const decoded = decodeCursor(query.cursor);
      if (typeof decoded.v === 'number') {
        const cursorId = new Types.ObjectId(decoded.id);
        stages.push({
          $match: {
            $or: [
              { askingPricePaise: { $lt: decoded.v } },
              { askingPricePaise: decoded.v, _id: { $lt: cursorId } },
            ],
          },
        });
      }
    }
    stages.push({ $sort: { askingPricePaise: -1, _id: -1 } });
  } else {
    if (query.cursor) {
      const decoded = decodeCursor(query.cursor);
      if (typeof decoded.v === 'string') {
        const cursorDate = new Date(decoded.v);
        const cursorId = new Types.ObjectId(decoded.id);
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
    stages.push({ $sort: { createdAt: -1, _id: -1 } });
  }

  stages.push({ $limit: query.limit + 1 });
  return stages;
}

export function buildListingNextCursor(doc: SearchListingDoc, query: ListingSearchQuery): string {
  const id = String(doc._id);
  if (isRelevanceSort(query)) {
    const score = typeof doc.searchScore === 'number' ? doc.searchScore : 0;
    return encodeCursor({ id, v: score });
  }
  if (query.sort === 'price_asc' || query.sort === 'price_desc') {
    return encodeCursor({ id, v: doc.askingPricePaise });
  }
  return encodeCursor({ id, v: doc.createdAt.toISOString() });
}

export class AtlasListingSearch implements ListingSearchRepository {
  public async search(query: ListingSearchQuery): Promise<SearchPageResult> {
    const pipeline = buildAtlasSearchPipeline(query);
    const docs = (await ListingModel.aggregate(pipeline)) as SearchListingDoc[];
    const hasMore = docs.length > query.limit;
    const items = hasMore ? docs.slice(0, query.limit) : docs;
    const last = items[items.length - 1];
    return {
      items,
      hasMore,
      nextCursor: hasMore && last ? buildListingNextCursor(last, query) : null,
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

    // Fallback has no relevance score engine, so relevance falls back deterministically to createdAt desc.
    const effectiveSort = query.sort === 'relevance' ? 'newest' : query.sort;
    const effectiveQuery: ListingSearchQuery = { ...query, sort: effectiveSort };

    if (query.cursor) {
      const decoded = decodeCursor(query.cursor);
      const cursorId = new Types.ObjectId(decoded.id);
      const cursorClause =
        effectiveSort === 'price_asc' && typeof decoded.v === 'number'
          ? {
              $or: [
                { askingPricePaise: { $gt: decoded.v } },
                { askingPricePaise: decoded.v, _id: { $gt: cursorId } },
              ],
            }
          : effectiveSort === 'price_desc' && typeof decoded.v === 'number'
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
      effectiveSort === 'price_asc'
        ? { askingPricePaise: 1, _id: 1 }
        : effectiveSort === 'price_desc'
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
      nextCursor: hasMore && last ? buildListingNextCursor(last, effectiveQuery) : null,
    };
  }
}

export function createListingSearchRepository(
  backend: 'atlas' | 'fallback',
): ListingSearchRepository {
  return backend === 'atlas' ? new AtlasListingSearch() : new RegexFallbackListingSearch();
}
