import { createHash } from 'node:crypto';
import type { Db } from 'mongodb';
import { APIError, betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import type { Logger } from 'pino';
import { isEmailDomainAllowed, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@bookloop/shared';
import type { AppEnv } from '../config/env.js';
import { hashPasswordArgon2id, verifyPasswordArgon2id } from '../lib/password.js';
import type { EmailDispatcher } from '../services/email/queue.js';

function shortHash(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 16);
}

export interface CreateAuthOptions {
  db: Db;
  env: AppEnv;
  emailDispatcher: EmailDispatcher;
  logger: Logger;
  requireEmailVerification?: boolean;
}

export function createAuth(options: CreateAuthOptions) {
  const { db, env, emailDispatcher, logger } = options;

  return betterAuth({
    appName: 'BookLoop',
    baseURL: env.betterAuthUrl,
    basePath: '/api/auth',
    secret: env.betterAuthSecret,
    database: mongodbAdapter(db),
    trustedOrigins: [env.clientUrl, env.betterAuthUrl],

    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
      requireEmailVerification: options.requireEmailVerification ?? true,
      // Explicitly override Better Auth's default scrypt with Argon2id
      password: {
        hash: (password) => hashPasswordArgon2id(password),
        verify: ({ hash, password }) => verifyPasswordArgon2id({ hash, password }),
      },
      sendResetPassword: async ({ user, url }) => {
        const key = shortHash(`reset:${user.id}:${url}`);
        try {
          await emailDispatcher.enqueue({
            type: 'password_reset',
            to: user.email,
            name: user.name,
            url,
            idempotencyKey: key,
          });
        } catch (err) {
          logger.error({ err, emailType: 'password_reset' }, 'Failed to enqueue reset email');
        }
      },
    },

    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => {
        const key = shortHash(`verify:${user.id}:${url}`);
        try {
          await emailDispatcher.enqueue({
            type: 'verify_email',
            to: user.email,
            name: user.name,
            url,
            idempotencyKey: key,
          });
        } catch (err) {
          logger.error({ err, emailType: 'verify_email' }, 'Failed to enqueue verification email');
        }
      },
    },

    user: {
      additionalFields: {
        role: {
          type: 'string',
          required: false,
          defaultValue: 'user',
          input: false, // Never writable from client sign-up/update
        },
        campus: {
          type: 'string',
          required: false,
          input: false,
        },
        bio: {
          type: 'string',
          required: false,
          input: false,
        },
        isBanned: {
          type: 'boolean',
          required: false,
          defaultValue: false,
          input: false,
        },
        bannedAt: {
          type: 'date',
          required: false,
          input: false,
        },
        deletedAt: {
          type: 'date',
          required: false,
          input: false,
        },
      },
    },

    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            // Empty ALLOWED_EMAIL_DOMAINS allows any verified email ONLY outside production.
            const allowAnyWhenEmpty = !env.isProduction;
            if (!isEmailDomainAllowed(user.email, env.allowedEmailDomains, allowAnyWhenEmpty)) {
              logger.warn({ code: 'EMAIL_DOMAIN_REJECTED' }, 'Rejected signup email domain');
              throw new APIError('FORBIDDEN', {
                message: 'Please sign up with an eligible college email address.',
              });
            }
            return { data: user };
          },
        },
      },
      session: {
        create: {
          before: async (session) => {
            const usersCol = db.collection('user');
            const userId = session.userId;
            const userDoc = await usersCol.findOne(await buildUserIdFilter(usersCol, userId), {
              projection: { isBanned: 1, deletedAt: 1 },
            });

            if (!userDoc || userDoc.deletedAt) {
              throw new APIError('FORBIDDEN', {
                message: 'This account is no longer active.',
              });
            }
            if (userDoc.isBanned === true) {
              throw new APIError('FORBIDDEN', {
                message: 'This account has been suspended.',
              });
            }
            return { data: session };
          },
        },
      },
    },

    advanced: {
      cookiePrefix: 'bookloop',
      useSecureCookies: env.isProduction,
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.isProduction,
      },
    },
  });
}

export type BookLoopAuth = ReturnType<typeof createAuth>;

import { ObjectId, type Collection, type Document } from 'mongodb';

export async function buildUserIdFilter(
  usersCol: Collection<Document>,
  id: string,
): Promise<Document> {
  if (ObjectId.isValid(id)) {
    const byObjId = await usersCol.findOne({ _id: new ObjectId(id) }, { projection: { _id: 1 } });
    if (byObjId) return { _id: new ObjectId(id) };
  }
  return { id };
}
