import type { NextFunction, Request, Response } from 'express';
import { fromNodeHeaders } from 'better-auth/node';
import { ObjectId, type Db } from 'mongodb';
import type { CurrentUserProfile, NotificationPrefs, UserRole } from '@bookloop/shared';
import type { BookLoopAuth } from '../auth/better-auth.js';
import { AppError } from '../lib/errors.js';

export type AuthenticatedRequestUser = CurrentUserProfile;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      currentUser?: AuthenticatedRequestUser;
    }
  }
}

export function normalizeNotificationPrefs(raw: unknown): NotificationPrefs {
  const record = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    emailOnRequest: typeof record.emailOnRequest === 'boolean' ? record.emailOnRequest : true,
    emailOnMessageReminder:
      typeof record.emailOnMessageReminder === 'boolean' ? record.emailOnMessageReminder : true,
  };
}

export function findUserFilter(id: string): Record<string, unknown> {
  if (ObjectId.isValid(id)) {
    return { $or: [{ _id: new ObjectId(id) }, { id }] };
  }
  return { id };
}

export function createAuthMiddleware(auth: BookLoopAuth, db: Db) {
  async function loadCurrentUser(req: Request): Promise<AuthenticatedRequestUser | null> {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });
    if (!session?.user) {
      return null;
    }

    const userDoc = await db.collection('user').findOne(findUserFilter(session.user.id), {
      projection: {
        _id: 1,
        id: 1,
        name: 1,
        email: 1,
        emailVerified: 1,
        role: 1,
        image: 1,
        campus: 1,
        bio: 1,
        isBanned: 1,
        deletedAt: 1,
        notificationPrefs: 1,
        createdAt: 1,
      },
    });

    if (!userDoc || userDoc.deletedAt || userDoc.isBanned === true) {
      return null;
    }

    const role: UserRole = userDoc.role === 'admin' ? 'admin' : 'user';
    const createdAt =
      userDoc.createdAt instanceof Date
        ? userDoc.createdAt.toISOString()
        : new Date().toISOString();

    return {
      id: typeof userDoc.id === 'string' ? userDoc.id : String(userDoc._id),
      name: String(userDoc.name ?? ''),
      email: String(userDoc.email ?? ''),
      emailVerified: Boolean(userDoc.emailVerified),
      role,
      avatarUrl:
        typeof userDoc.image === 'string' && userDoc.image.length > 0 ? userDoc.image : null,
      campus:
        typeof userDoc.campus === 'string' && userDoc.campus.length > 0 ? userDoc.campus : null,
      bio: typeof userDoc.bio === 'string' && userDoc.bio.length > 0 ? userDoc.bio : null,
      notificationPrefs: normalizeNotificationPrefs(userDoc.notificationPrefs),
      createdAt,
    };
  }

  return {
    async requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
      try {
        const user = await loadCurrentUser(req);
        if (!user) {
          next(new AppError(401, 'UNAUTHORIZED', 'Please sign in to continue'));
          return;
        }
        req.currentUser = user;
        next();
      } catch (err) {
        next(err);
      }
    },

    async optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
      try {
        const user = await loadCurrentUser(req);
        if (user) {
          req.currentUser = user;
        }
        next();
      } catch {
        // Optional auth degrades gracefully to logged-out view on transient lookup failure
        next();
      }
    },

    requireRole(role: UserRole) {
      return (req: Request, _res: Response, next: NextFunction): void => {
        if (!req.currentUser) {
          next(new AppError(401, 'UNAUTHORIZED', 'Please sign in to continue'));
          return;
        }
        if (req.currentUser.role !== role) {
          next(new AppError(403, 'FORBIDDEN', 'You do not have permission for this action'));
          return;
        }
        next();
      };
    },
  };
}
