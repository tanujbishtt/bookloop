import { Types } from 'mongoose';
import { AppError } from './errors.js';

export interface CursorPayload {
  id: string;
  /** Primary sort value (ISO timestamp string or integer price). */
  v: string | number;
}

export function encodeCursor(payload: CursorPayload): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

export function decodeCursor(raw: string): CursorPayload {
  try {
    const decoded = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as unknown;
    if (!decoded || typeof decoded !== 'object') {
      throw new Error('Not an object');
    }
    const { id, v } = decoded as { id?: unknown; v?: unknown };
    if (typeof id !== 'string' || !Types.ObjectId.isValid(id)) {
      throw new Error('Invalid id');
    }
    if (typeof v !== 'string' && typeof v !== 'number') {
      throw new Error('Invalid sort value');
    }
    return { id, v };
  } catch {
    throw new AppError(400, 'INVALID_CURSOR', 'Invalid pagination cursor');
  }
}
