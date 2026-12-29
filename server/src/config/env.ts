import { z } from 'zod';
import { parseAllowedDomains } from '@bookloop/shared';

const nodeEnvSchema = z.enum(['development', 'test', 'production']);
const searchBackendSchema = z.enum(['atlas', 'fallback']);
const logLevelSchema = z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']);

const rawEnvSchema = z
  .object({
    NODE_ENV: nodeEnvSchema.default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    CLIENT_URL: z.string().url('CLIENT_URL must be a valid URL').default('http://localhost:5173'),
    MONGODB_URI: z
      .string()
      .min(1, 'MONGODB_URI is required')
      .refine(
        (value) => value.startsWith('mongodb://') || value.startsWith('mongodb+srv://'),
        'MONGODB_URI must start with mongodb:// or mongodb+srv://',
      ),
    REDIS_URL: z
      .string()
      .min(1, 'REDIS_URL is required')
      .refine(
        (value) => value.startsWith('redis://') || value.startsWith('rediss://'),
        'REDIS_URL must start with redis:// or rediss://',
      )
      .default('redis://127.0.0.1:6379'),
    BETTER_AUTH_SECRET: z
      .string()
      .min(32, 'BETTER_AUTH_SECRET must be at least 32 characters')
      .default('dev-only-change-me-in-env-32-chars-minimum!'),
    BETTER_AUTH_URL: z
      .string()
      .url('BETTER_AUTH_URL must be a valid URL')
      .default('http://localhost:4000'),
    ALLOWED_EMAIL_DOMAINS: z.string().optional().default(''),
    BREVO_API_KEY: z.string().optional().default(''),
    EMAIL_FROM: z.string().min(3).default('BookLoop <noreply@example.com>'),
    EMAIL_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(8000),
    CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
    CLOUDINARY_API_KEY: z.string().optional().default(''),
    CLOUDINARY_API_SECRET: z.string().optional().default(''),
    SEARCH_BACKEND: searchBackendSchema.optional(),
    LOG_LEVEL: logLevelSchema.default('info'),
    REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(15000),
  })
  .superRefine((data, ctx) => {
    const domains = parseAllowedDomains(data.ALLOWED_EMAIL_DOMAINS);
    if (data.NODE_ENV === 'production') {
      if (domains.length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['ALLOWED_EMAIL_DOMAINS'],
          message: 'ALLOWED_EMAIL_DOMAINS must contain at least one domain in production',
        });
      }

      if (data.SEARCH_BACKEND === 'fallback') {
        ctx.addIssue({
          code: 'custom',
          path: ['SEARCH_BACKEND'],
          message: 'SEARCH_BACKEND="fallback" is not allowed in production; use "atlas"',
        });
      }

      if (!data.BREVO_API_KEY.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['BREVO_API_KEY'],
          message: 'BREVO_API_KEY is required in production',
        });
      }

      if (data.BETTER_AUTH_SECRET.startsWith('dev-only-')) {
        ctx.addIssue({
          code: 'custom',
          path: ['BETTER_AUTH_SECRET'],
          message: 'BETTER_AUTH_SECRET must be set to a real random secret in production',
        });
      }

      if (!data.BETTER_AUTH_URL.startsWith('https://')) {
        ctx.addIssue({
          code: 'custom',
          path: ['BETTER_AUTH_URL'],
          message: 'BETTER_AUTH_URL must use https:// in production',
        });
      }

      if (
        !data.CLOUDINARY_CLOUD_NAME.trim() ||
        !data.CLOUDINARY_API_KEY.trim() ||
        !data.CLOUDINARY_API_SECRET.trim()
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['CLOUDINARY_CLOUD_NAME'],
          message:
            'CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are required in production',
        });
      }
    }
  });

export interface AppEnv {
  nodeEnv: z.infer<typeof nodeEnvSchema>;
  isProduction: boolean;
  port: number;
  clientUrl: string;
  mongodbUri: string;
  redisUrl: string;
  betterAuthSecret: string;
  betterAuthUrl: string;
  allowedEmailDomains: string[];
  brevoApiKey: string;
  emailFrom: string;
  emailTimeoutMs: number;
  cloudinaryCloudName: string;
  cloudinaryApiKey: string;
  cloudinaryApiSecret: string;
  searchBackend: z.infer<typeof searchBackendSchema>;
  logLevel: z.infer<typeof logLevelSchema>;
  requestTimeoutMs: number;
}

export function parseEnv(source: Record<string, string | undefined>): AppEnv {
  const parsed = rawEnvSchema.safeParse(source);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${formatted}`);
  }

  const data = parsed.data;
  const searchBackend =
    data.SEARCH_BACKEND ?? (data.NODE_ENV === 'production' ? 'atlas' : 'fallback');

  return {
    nodeEnv: data.NODE_ENV,
    isProduction: data.NODE_ENV === 'production',
    port: data.PORT,
    clientUrl: data.CLIENT_URL.replace(/\/+$/, ''),
    mongodbUri: data.MONGODB_URI,
    redisUrl: data.REDIS_URL,
    betterAuthSecret: data.BETTER_AUTH_SECRET,
    betterAuthUrl: data.BETTER_AUTH_URL.replace(/\/+$/, ''),
    allowedEmailDomains: parseAllowedDomains(data.ALLOWED_EMAIL_DOMAINS),
    brevoApiKey: data.BREVO_API_KEY.trim(),
    emailFrom: data.EMAIL_FROM.trim(),
    emailTimeoutMs: data.EMAIL_TIMEOUT_MS,
    cloudinaryCloudName: data.CLOUDINARY_CLOUD_NAME.trim(),
    cloudinaryApiKey: data.CLOUDINARY_API_KEY.trim(),
    cloudinaryApiSecret: data.CLOUDINARY_API_SECRET.trim(),
    searchBackend,
    logLevel: data.LOG_LEVEL,
    requestTimeoutMs: data.REQUEST_TIMEOUT_MS,
  };
}
