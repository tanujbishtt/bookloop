import { describe, expect, it } from 'vitest';
import type { PublicListingDTO } from '@bookloop/shared';
import { buildAtlasSearchPipeline } from './listing-search.js';
import { injectListingMetaTags } from '../../lib/og-inject.js';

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

  it('uses searchScore sorting when sort=relevance and q is present', () => {
    const stages = buildAtlasSearchPipeline({
      q: '978-0-262-04630-5',
      sort: 'relevance',
      limit: 10,
    });

    expect(JSON.stringify(stages)).toContain('9780262046305');
    expect(JSON.stringify(stages)).toContain('searchScore');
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
