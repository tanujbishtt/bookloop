import { ObjectId, type Db } from 'mongodb';
import type { AuthListingDTO, PublicListingDTO, PublicUserProfile } from '@bookloop/shared';
import type { ListingDoc } from '../../models/listing.js';

/**
 * Converts a ListingDoc to PublicListingDTO (for logged-out visitors).
 * STRICTLY omits sellerId, seller profile, and meetupArea.
 */
export function toPublicListingDTO(doc: ListingDoc): PublicListingDTO {
  return {
    id: String(doc._id),
    title: doc.title,
    author: doc.author,
    isbn: doc.isbn ?? null,
    edition: doc.edition ?? null,
    subject: doc.subject,
    description: doc.description,
    condition: doc.condition,
    publicationYear: doc.publicationYear ?? null,
    originalPricePaise: doc.originalPricePaise,
    askingPricePaise: doc.askingPricePaise,
    type: doc.type,
    exchangePreferences: doc.exchangePreferences ?? null,
    photos: (doc.photos ?? []).map((p) => ({
      uploadId: p.uploadId,
      publicId: p.publicId,
      url: p.url,
      width: p.width,
      height: p.height,
      alt: p.alt,
      order: p.order,
    })),
    status: doc.status,
    aiPriceAssessment: {
      formulaLowPaise: doc.aiPriceAssessment?.formulaLowPaise ?? null,
      formulaHighPaise: doc.aiPriceAssessment?.formulaHighPaise ?? null,
      llmStatus: doc.aiPriceAssessment?.llmStatus ?? 'skipped',
      finalLowPaise: doc.aiPriceAssessment?.finalLowPaise ?? null,
      finalHighPaise: doc.aiPriceAssessment?.finalHighPaise ?? null,
      assessedAt:
        doc.aiPriceAssessment?.assessedAt instanceof Date
          ? doc.aiPriceAssessment.assessedAt.toISOString()
          : null,
    },
    savedCount: doc.savedCount ?? 0,
    createdAt:
      doc.createdAt instanceof Date ? doc.createdAt.toISOString() : new Date().toISOString(),
    updatedAt:
      doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : new Date().toISOString(),
  };
}

export function toAuthListingDTO(
  doc: ListingDoc,
  context: {
    seller: PublicUserProfile | null;
    isSaved: boolean;
    viewerId: string;
  },
): AuthListingDTO {
  return {
    ...toPublicListingDTO(doc),
    seller: context.seller,
    meetupArea: doc.meetupArea ?? null,
    isSaved: context.isSaved,
    isOwner: doc.sellerId === context.viewerId,
  };
}

/**
 * Batched lookup of public seller profiles (single query — prevents N+1!).
 * NEVER selects email, password, role, or isBanned.
 */
export async function loadPublicUsersMap(
  db: Db,
  userIds: readonly string[],
): Promise<Map<string, PublicUserProfile>> {
  const unique = [...new Set(userIds.filter(Boolean))];
  const map = new Map<string, PublicUserProfile>();
  if (unique.length === 0) return map;

  const objectIds = unique.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id));
  const orConditions: Record<string, unknown>[] = [{ id: { $in: unique } }];
  if (objectIds.length > 0) {
    orConditions.push({ _id: { $in: objectIds } });
  }

  const docs = await db
    .collection('user')
    .find(
      { $or: orConditions, deletedAt: null, isBanned: { $ne: true } },
      {
        projection: {
          _id: 1,
          id: 1,
          name: 1,
          image: 1,
          campus: 1,
          bio: 1,
          createdAt: 1,
        },
      },
    )
    .toArray();

  for (const doc of docs) {
    const profile: PublicUserProfile = {
      id: typeof doc.id === 'string' ? doc.id : String(doc._id),
      name: String(doc.name ?? ''),
      avatarUrl: typeof doc.image === 'string' && doc.image.length > 0 ? doc.image : null,
      campus: typeof doc.campus === 'string' && doc.campus.length > 0 ? doc.campus : null,
      bio: typeof doc.bio === 'string' && doc.bio.length > 0 ? doc.bio : null,
      memberSince:
        doc.createdAt instanceof Date ? doc.createdAt.toISOString() : new Date().toISOString(),
    };
    map.set(profile.id, profile);
    map.set(String(doc._id), profile);
  }

  return map;
}
