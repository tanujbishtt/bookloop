import { Schema, model, type Document, type Model } from 'mongoose';

export type IdempotencyState = 'in_progress' | 'completed';

export interface IdempotencyKeyDoc extends Document {
  key: string;
  userId: string;
  route: string;
  state: IdempotencyState;
  statusCode: number | null;
  responseBody: Record<string, unknown> | null;
  expiresAt: Date;
  createdAt: Date;
}

const idempotencyKeySchema = new Schema<IdempotencyKeyDoc>(
  {
    key: { type: String, required: true },
    userId: { type: String, required: true },
    route: { type: String, required: true },
    state: { type: String, enum: ['in_progress', 'completed'], required: true },
    statusCode: { type: Number, default: null },
    responseBody: { type: Schema.Types.Mixed, default: null },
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
