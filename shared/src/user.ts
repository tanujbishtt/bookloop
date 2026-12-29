import { z } from 'zod';
import type { UserRole } from './enums.js';

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(PASSWORD_MAX_LENGTH, `Password must be at most ${PASSWORD_MAX_LENGTH} characters`);

export const signupFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name must be at most 80 characters'),
  email: z.string().trim().email('Enter a valid email address').max(254),
  password: passwordSchema,
});

export const loginFormSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(254),
  password: z.string().min(1, 'Password is required').max(PASSWORD_MAX_LENGTH),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(254),
});

export const resetPasswordFormSchema = z
  .object({
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const notificationPrefsSchema = z
  .object({
    emailOnRequest: z.boolean().optional(),
    emailOnMessageReminder: z.boolean().optional(),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(80, 'Name must be at most 80 characters')
      .optional(),
    campus: z.string().trim().max(120, 'Campus must be at most 120 characters').optional(),
    bio: z.string().trim().max(280, 'Bio must be at most 280 characters').optional(),
    notificationPrefs: notificationPrefsSchema.optional(),
  })
  .strict();

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const deleteAccountSchema = z
  .object({
    password: z.string().min(1, 'Current password is required').max(PASSWORD_MAX_LENGTH),
    confirmText: z.literal('DELETE', {
      error: 'Type DELETE to confirm account deletion',
    }),
  })
  .strict();

export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;

export interface NotificationPrefs {
  emailOnRequest: boolean;
  emailOnMessageReminder: boolean;
}

/** Public profile returned ONLY to authenticated users (never contains email or phone). */
export interface PublicUserProfile {
  id: string;
  name: string;
  avatarUrl: string | null;
  campus: string | null;
  bio: string | null;
  memberSince: string;
}

/** Private profile returned ONLY to the signed-in owner via GET /api/v1/users/me. */
export interface CurrentUserProfile {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: UserRole;
  avatarUrl: string | null;
  campus: string | null;
  bio: string | null;
  notificationPrefs: NotificationPrefs;
  createdAt: string;
}
