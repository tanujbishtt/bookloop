import { z } from 'zod';

export const USER_ROLES = ['user', 'admin'] as const;
export const userRoleSchema = z.enum(USER_ROLES);
export type UserRole = z.infer<typeof userRoleSchema>;

export const LISTING_CONDITIONS = ['new', 'like_new', 'good', 'fair', 'worn'] as const;
export const listingConditionSchema = z.enum(LISTING_CONDITIONS);
export type ListingCondition = z.infer<typeof listingConditionSchema>;

export const LISTING_CONDITION_LABELS: Record<ListingCondition, string> = {
  new: 'New',
  like_new: 'Like New',
  good: 'Good',
  fair: 'Fair',
  worn: 'Worn',
};

export const LISTING_TYPES = ['sell', 'exchange', 'both'] as const;
export const listingTypeSchema = z.enum(LISTING_TYPES);
export type ListingType = z.infer<typeof listingTypeSchema>;

export const LISTING_STATUSES = ['available', 'reserved', 'sold', 'exchanged', 'removed'] as const;
export const listingStatusSchema = z.enum(LISTING_STATUSES);
export type ListingStatus = z.infer<typeof listingStatusSchema>;

export const REQUEST_TYPES = ['buy', 'exchange'] as const;
export const requestTypeSchema = z.enum(REQUEST_TYPES);
export type RequestType = z.infer<typeof requestTypeSchema>;

export const REQUEST_STATUSES = [
  'pending',
  'accepted',
  'rejected',
  'cancelled',
  'completed',
] as const;
export const requestStatusSchema = z.enum(REQUEST_STATUSES);
export type RequestStatus = z.infer<typeof requestStatusSchema>;

export const UPLOAD_PURPOSES = ['listing', 'avatar'] as const;
export const uploadPurposeSchema = z.enum(UPLOAD_PURPOSES);
export type UploadPurpose = z.infer<typeof uploadPurposeSchema>;

export const UPLOAD_STATUSES = ['pending', 'attached', 'deleted'] as const;
export const uploadStatusSchema = z.enum(UPLOAD_STATUSES);
export type UploadStatus = z.infer<typeof uploadStatusSchema>;

export const REPORT_TARGET_TYPES = ['user', 'listing', 'message'] as const;
export const reportTargetTypeSchema = z.enum(REPORT_TARGET_TYPES);
export type ReportTargetType = z.infer<typeof reportTargetTypeSchema>;

export const REPORT_REASONS = [
  'spam',
  'scam',
  'harassment',
  'inappropriate',
  'fake_listing',
  'other',
] as const;
export const reportReasonSchema = z.enum(REPORT_REASONS);
export type ReportReason = z.infer<typeof reportReasonSchema>;

export const REPORT_STATUSES = ['open', 'reviewing', 'resolved', 'dismissed'] as const;
export const reportStatusSchema = z.enum(REPORT_STATUSES);
export type ReportStatus = z.infer<typeof reportStatusSchema>;

export const SYSTEM_EVENTS = [
  'request_sent',
  'request_accepted',
  'request_rejected',
  'request_cancelled',
  'deal_completed',
  'listing_removed',
  'user_banned',
  'account_deleted',
] as const;
export const systemEventSchema = z.enum(SYSTEM_EVENTS);
export type SystemEvent = z.infer<typeof systemEventSchema>;

export const AI_ASSESSMENT_STATUSES = ['pending', 'completed', 'failed', 'skipped'] as const;
export const aiAssessmentStatusSchema = z.enum(AI_ASSESSMENT_STATUSES);
export type AiAssessmentStatus = z.infer<typeof aiAssessmentStatusSchema>;
