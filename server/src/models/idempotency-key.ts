import { Schema, model, type Document, type Model } from 'mongoose';

export interface IdempotencyKeyDoc extends Document {
  key: string;
  userId: string;
  route: string;
  statusCode: number;
  responseBody: Record<string, unknown>;
  expiresAt: Date;
  createdAt: Date;
}

const idempotencyKeySchema = new Schema<IdempotencyKeyDoc>(
  {
    key: { type: String, required: true },
    userId: { type: String, required: true },
    route: { type: String, required: true },
    statusCode: { type: Number, required: true },
    responseBody: { type: Schema.Types.Mixed, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'idempotencyKeys' },
);

idempotencyKeySchema.index({ key: 1, userId: 1, route: 1 }, { unique: true });
idempotencyKeySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const IdempotencyKeyModel: Model<IdempotencyKeyDoc> = model<IdempotencyKeyDoc>(
  'IdempotencyKey',
  idempotencyKeySchema,
);
