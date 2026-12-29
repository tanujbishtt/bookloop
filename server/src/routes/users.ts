import { Router, type NextFunction, type Request, type Response } from 'express';
import { ObjectId, type Db } from 'mongodb';
import {
  deleteAccountSchema,
  updateProfileSchema,
  type ApiSuccess,
  type CurrentUserProfile,
  type PublicUserProfile,
} from '@bookloop/shared';
import { AppError } from '../lib/errors.js';
import { verifyPasswordArgon2id } from '../lib/password.js';
import { findUserFilter, normalizeNotificationPrefs } from '../middleware/auth.js';

export interface UsersRouterOptions {
  db: Db;
  requireAuth: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  rateLimitMiddleware?: (req: Request, res: Response, next: NextFunction) => Promise<void>;
}

export function createUsersRouter(options: UsersRouterOptions): Router {
  const { db, requireAuth, rateLimitMiddleware } = options;
  const router = Router();
  const usersCol = db.collection('user');
  const sessionsCol = db.collection('session');
  const accountsCol = db.collection('account');

  // All /api/v1/users routes require authentication (seller profiles are login-gated).
  router.use((req, res, next) => {
    void requireAuth(req, res, next);
  });

  if (rateLimitMiddleware) {
    router.use((req, res, next) => {
      void rateLimitMiddleware(req, res, next);
    });
  }

  router.get('/me', (req, res) => {
    const requestId = typeof req.id === 'string' ? req.id : 'unknown';
    const user = req.currentUser;
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Please sign in to continue');
    }

    const payload: ApiSuccess<CurrentUserProfile> = {
      ok: true,
      data: user,
      requestId,
    };
    res.status(200).json(payload);
  });

  router.patch('/me', async (req, res, next) => {
    try {
      const requestId = typeof req.id === 'string' ? req.id : 'unknown';
      const user = req.currentUser;
      if (!user) {
        next(new AppError(401, 'UNAUTHORIZED', 'Please sign in to continue'));
        return;
      }

      const parsed = updateProfileSchema.parse(req.body);
      const setFields: Record<string, unknown> = { updatedAt: new Date() };

      if (parsed.name !== undefined) setFields.name = parsed.name;
      if (parsed.campus !== undefined) setFields.campus = parsed.campus || null;
      if (parsed.bio !== undefined) setFields.bio = parsed.bio || null;
      if (parsed.notificationPrefs !== undefined) {
        const merged = {
          ...normalizeNotificationPrefs(user.notificationPrefs),
          ...parsed.notificationPrefs,
        };
        setFields.notificationPrefs = merged;
      }

      await usersCol.updateOne(findUserFilter(user.id), { $set: setFields });

      const updated: CurrentUserProfile = {
        ...user,
        name: parsed.name ?? user.name,
        campus: parsed.campus !== undefined ? parsed.campus || null : user.campus,
        bio: parsed.bio !== undefined ? parsed.bio || null : user.bio,
        notificationPrefs:
          parsed.notificationPrefs !== undefined
            ? {
                emailOnRequest:
                  parsed.notificationPrefs.emailOnRequest ?? user.notificationPrefs.emailOnRequest,
                emailOnMessageReminder:
                  parsed.notificationPrefs.emailOnMessageReminder ??
                  user.notificationPrefs.emailOnMessageReminder,
              }
            : user.notificationPrefs,
      };

      const payload: ApiSuccess<CurrentUserProfile> = {
        ok: true,
        data: updated,
        requestId,
      };
      res.status(200).json(payload);
    } catch (err) {
      next(err);
    }
  });

  // Public profile — login REQUIRED, NEVER returns email or phone.
  router.get('/:id/public', async (req, res, next) => {
    try {
      const requestId = typeof req.id === 'string' ? req.id : 'unknown';
      const targetId = String(req.params.id ?? '');

      if (!targetId || targetId.length > 64) {
        next(new AppError(400, 'INVALID_ID', 'Invalid user identifier'));
        return;
      }

      const userDoc = await usersCol.findOne(findUserFilter(targetId), {
        projection: {
          _id: 1,
          id: 1,
          name: 1,
          image: 1,
          campus: 1,
          bio: 1,
          isBanned: 1,
          deletedAt: 1,
          createdAt: 1,
        },
      });

      if (!userDoc || userDoc.deletedAt || userDoc.isBanned === true) {
        next(new AppError(404, 'USER_NOT_FOUND', 'User not found'));
        return;
      }

      const memberSince =
        userDoc.createdAt instanceof Date
          ? userDoc.createdAt.toISOString()
          : new Date().toISOString();

      const profile: PublicUserProfile = {
        id: typeof userDoc.id === 'string' ? userDoc.id : String(userDoc._id),
        name: String(userDoc.name ?? ''),
        avatarUrl:
          typeof userDoc.image === 'string' && userDoc.image.length > 0 ? userDoc.image : null,
        campus:
          typeof userDoc.campus === 'string' && userDoc.campus.length > 0 ? userDoc.campus : null,
        bio: typeof userDoc.bio === 'string' && userDoc.bio.length > 0 ? userDoc.bio : null,
        memberSince,
      };

      const payload: ApiSuccess<PublicUserProfile> = {
        ok: true,
        data: profile,
        requestId,
      };
      res.status(200).json(payload);
    } catch (err) {
      next(err);
    }
  });

  // Account deletion: password re-auth, anonymize PII, delete sessions & credential hash.
  // Phases 3–5 add listing/request transaction cleanup and Socket.IO disconnect hooks here.
  router.delete('/me', async (req, res, next) => {
    try {
      const requestId = typeof req.id === 'string' ? req.id : 'unknown';
      const user = req.currentUser;
      if (!user) {
        next(new AppError(401, 'UNAUTHORIZED', 'Please sign in to continue'));
        return;
      }

      const parsed = deleteAccountSchema.parse(req.body);
      const userIdCandidates = ObjectId.isValid(user.id)
        ? [{ userId: new ObjectId(user.id) }, { userId: user.id }]
        : [{ userId: user.id }];

      const credentialAccount = await accountsCol.findOne({
        $and: [{ $or: userIdCandidates }, { providerId: 'credential' }],
      });

      if (!credentialAccount || typeof credentialAccount.password !== 'string') {
        next(new AppError(400, 'ACCOUNT_NO_PASSWORD', 'Password verification unavailable'));
        return;
      }

      const validPassword = await verifyPasswordArgon2id({
        hash: credentialAccount.password,
        password: parsed.password,
      });

      if (!validPassword) {
        next(new AppError(401, 'INVALID_PASSWORD', 'Current password is incorrect'));
        return;
      }

      const tombstoneEmail = `deleted+${user.id}@deleted.invalid`;
      const now = new Date();

      await usersCol.updateOne(findUserFilter(user.id), {
        $set: {
          name: 'Deleted User',
          email: tombstoneEmail,
          emailVerified: false,
          image: null,
          campus: null,
          bio: null,
          deletedAt: now,
          updatedAt: now,
          notificationPrefs: {
            emailOnRequest: false,
            emailOnMessageReminder: false,
          },
        },
      });

      await accountsCol.deleteMany({ $or: userIdCandidates });
      await sessionsCol.deleteMany({ $or: userIdCandidates });

      // Remove user's open listings (keep sold/exchanged anonymized) and expire pending uploads
      await db
        .collection('listings')
        .updateMany(
          { sellerId: user.id, status: { $in: ['available', 'reserved'] }, deletedAt: null },
          { $set: { status: 'removed', reservedByRequestId: null, deletedAt: now } },
        );
      await db
        .collection('uploads')
        .updateMany(
          { ownerId: user.id, status: 'pending' },
          { $set: { status: 'deleted', expiresAt: null, purgedAt: null } },
        );

      res.clearCookie('bookloop.session_token', { path: '/' });
      res.clearCookie('__Secure-bookloop.session_token', { path: '/' });

      const payload: ApiSuccess<{ deleted: true }> = {
        ok: true,
        data: { deleted: true },
        requestId,
      };
      res.status(200).json(payload);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
