import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { PublicListingDTO } from '@bookloop/shared';
import { Types } from 'mongoose';
import {
  buildAtlasSearchPipeline,
  buildListingNextCursor,
  type SearchListingDoc,
} from './listing-search.js';
import { decodeCursor } from '../../lib/cursor.js';
import { injectListingMetaTags } from '../../lib/og-inject.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('buildAtlasSearchPipeline', () => {
  it('builds fuzzy $search stage with filters, price bounds, and sort', () => {
    const stages = buildAtlasSearchPipeline({
      q: 'operating sytem',
      subject: 'Computer Science',
      type: 'both',
      condition: 'good',
      minPricePaise: 10000,
      maxPricePaise: 60000,
      sort: 'price_asc',
      limit: 12,
    });

    const searchStage = stages[0] as {
      $search: {
        index: string;
        compound: {
          filter: Record<string, unknown>[];
          must: Record<string, unknown>[];
        };
      };
    };

    expect(searchStage.$search.index).toBe('listings_search');
    expect(searchStage.$search.compound.filter).toEqual(
      expect.arrayContaining([
        { equals: { path: 'status', value: 'available' } },
        { equals: { path: 'subject', value: 'Computer Science' } },
        { equals: { path: 'type', value: 'both' } },
        { equals: { path: 'condition', value: 'good' } },
        { range: { path: 'askingPricePaise', gte: 10000, lte: 60000 } },
      ]),
    );
    expect(JSON.stringify(searchStage.$search.compound.must)).toContain('"maxEdits":1');
    expect(stages.some((s) => '$sort' in s)).toBe(true);
    expect(stages[stages.length - 1]).toEqual({ $limit: 13 });
  });

  it('uses numeric searchScore cursor consistently for relevance page 2', () => {
    const query = {
      q: '978-0-262-04630-5',
      sort: 'relevance' as const,
      limit: 10,
    };

    const lastPage1Doc = {
      _id: new Types.ObjectId('65f0000000000000000000aa'),
      searchScore: 4.25,
      askingPricePaise: 50000,
      createdAt: new Date('2026-12-01T00:00:00.000Z'),
    } as unknown as SearchListingDoc;

    // Cursor MUST store numeric searchScore, NOT createdAt ISO string!
    const cursor = buildListingNextCursor(lastPage1Doc, query);
    expect(decodeCursor(cursor)).toEqual({
      id: '65f0000000000000000000aa',
      v: 4.25,
    });

    const page2Stages = buildAtlasSearchPipeline({ ...query, cursor });
    const serialized = JSON.stringify(page2Stages);
    expect(serialized).toContain('9780262046305');
    expect(serialized).toContain('searchScore');
    expect(serialized).toContain('"$lt":4.25');
    expect(serialized).toContain('"searchScore":4.25');
    expect(serialized).toContain('{"$sort":{"searchScore":-1,"_id":-1}}');
    // Confirm createdAt is NOT used as the relevance page 2 boundary
    expect(serialized).not.toContain('2026-12-01T00:00:00.000Z');
  });

  it('ships docs/atlas-search/listings_search.json matching all queried fields', () => {
    const indexPath = path.resolve(__dirname, '../../../../docs/atlas-search/listings_search.json');
    const json = JSON.parse(fs.readFileSync(indexPath, 'utf8')) as {
      mappings: { dynamic: boolean; fields: Record<string, unknown> };
    };
    expect(json.mappings.dynamic).toBe(false);
    for (const field of [
      'title',
      'author',
      'subject',
      'isbn',
      'description',
      'status',
      'type',
      'condition',
      'askingPricePaise',
      'createdAt',
    ]) {
      expect(json.mappings.fields[field]).toBeDefined();
    }
  });
});

describe('injectListingMetaTags', () => {
  it('escapes HTML and omits private seller/meetup details', () => {
    const html = `<html><head><title>Old</title><meta name="description" content="Old" /></head><body></body></html>`;
    const listing: PublicListingDTO = {
      id: 'abc',
      title: 'Algorithms <script>alert(1)</script>',
      author: 'CLRS',
      isbn: null,
      edition: null,
      subject: 'Computer Science',
      description: 'Clean "copy" with <b>notes</b>',
      condition: 'good',
      publicationYear: 2022,
      originalPricePaise: 90000,
      askingPricePaise: 50000,
      type: 'sell',
      exchangePreferences: null,
      photos: [],
      status: 'available',
      aiPriceAssessment: {
        formulaLowPaise: null,
        formulaHighPaise: null,
        llmStatus: 'skipped',
        finalLowPaise: null,
        finalHighPaise: null,
        assessedAt: null,
      },
      savedCount: 0,
      createdAt: '2026-12-29T00:00:00.000Z',
      updatedAt: '2026-12-29T00:00:00.000Z',
    };

    const injected = injectListingMetaTags(html, listing, 'https://bookloop.example/books/abc');
    expect(injected).not.toContain('<script>');
    expect(injected).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(injected).toContain('₹500');
    expect(injected).toContain('property="og:image" content="/og-image.png"');
    expect(injected).not.toContain('meetupArea');
    expect(injected).not.toContain('seller');
  });
});
