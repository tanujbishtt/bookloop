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
    ALLOWED_EMAIL_DOMAINS: z.string().optional().default(''),
    SEARCH_BACKEND: searchBackendSchema.optional(),
    LOG_LEVEL: logLevelSchema.default('info'),
    REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(15000),
  })
  .superRefine((data, ctx) => {
    const domains = parseAllowedDomains(data.ALLOWED_EMAIL_DOMAINS);
    if (data.NODE_ENV === 'production' && domains.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['ALLOWED_EMAIL_DOMAINS'],
        message: 'ALLOWED_EMAIL_DOMAINS must contain at least one domain in production',
      });
    }

    if (data.NODE_ENV === 'production' && data.SEARCH_BACKEND === 'fallback') {
      ctx.addIssue({
        code: 'custom',
        path: ['SEARCH_BACKEND'],
        message: 'SEARCH_BACKEND="fallback" is not allowed in production; use "atlas"',
      });
    }
  });

export interface AppEnv {
  nodeEnv: z.infer<typeof nodeEnvSchema>;
  isProduction: boolean;
  port: number;
  clientUrl: string;
  mongodbUri: string;
  allowedEmailDomains: string[];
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
    allowedEmailDomains: parseAllowedDomains(data.ALLOWED_EMAIL_DOMAINS),
    searchBackend,
    logLevel: data.LOG_LEVEL,
    requestTimeoutMs: data.REQUEST_TIMEOUT_MS,
  };
}
