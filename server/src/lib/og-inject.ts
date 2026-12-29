import { formatInr, LISTING_CONDITION_LABELS } from '@bookloop/shared';
import type { PublicListingDTO } from '@bookloop/shared';

function escapeHtmlAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Injects escaped Open Graph, Twitter, and meta tags for a listing page into index.html
 * so non-JS link crawlers get rich previews WITHOUT exposing seller info or meetupArea.
 */
export function injectListingMetaTags(
  indexHtml: string,
  listing: PublicListingDTO,
  pageUrl: string,
): string {
  const title = `${listing.title} (${formatInr(listing.askingPricePaise)}) — BookLoop`;
  const condLabel = LISTING_CONDITION_LABELS[listing.condition];
  const rawDesc = `${listing.author} · ${condLabel} · ${listing.description.slice(0, 140)}`;
  const imageUrl = listing.photos[0]?.url ?? '/og-image.png';

  const safeTitle = escapeHtmlAttr(title);
  const safeDesc = escapeHtmlAttr(rawDesc);
  const safeImage = escapeHtmlAttr(imageUrl);
  const safeUrl = escapeHtmlAttr(pageUrl);

  const metaBlock = [
    `<title>${safeTitle}</title>`,
    `<meta name="description" content="${safeDesc}" />`,
    `<meta property="og:title" content="${safeTitle}" />`,
    `<meta property="og:description" content="${safeDesc}" />`,
    `<meta property="og:type" content="product" />`,
    `<meta property="og:url" content="${safeUrl}" />`,
    `<meta property="og:image" content="${safeImage}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${safeTitle}" />`,
    `<meta name="twitter:description" content="${safeDesc}" />`,
    `<meta name="twitter:image" content="${safeImage}" />`,
  ].join('\n    ');

  // Strip existing title / description / og / twitter tags before injecting listing-specific ones
  const cleaned = indexHtml
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+(?:name="(?:description|twitter:[^"]+)"|property="og:[^"]+")[^>]*>/gi, '');

  return cleaned.replace('</head>', `    ${metaBlock}\n  </head>`);
}
