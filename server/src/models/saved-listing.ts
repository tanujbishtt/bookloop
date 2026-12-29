import { Schema, model, type Document, type Model } from 'mongoose';

export interface SavedListingDoc extends Document {
  userId: string;
  listingId: string;
  createdAt: Date;
}

const savedListingSchema = new Schema<SavedListingDoc>(
  {
    userId: { type: String, required: true },
    listingId: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'savedListings' },
);

savedListingSchema.index({ userId: 1, listingId: 1 }, { unique: true });
savedListingSchema.index({ userId: 1, createdAt: -1, _id: -1 });

export const SavedListingModel: Model<SavedListingDoc> = model<SavedListingDoc>(
  'SavedListing',
  savedListingSchema,
);
