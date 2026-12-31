import 'dotenv/config';
import { z } from 'zod';

function normalizeOrigin(value) {
  if (typeof value !== 'string') return value;
  return value.trim().replace(/\/+$/, '');
}

function isValidHttpOrigin(value) {
  if (!value || value === '*') return false;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    // Ensure origin-only (no path/query/hash)
    return parsed.origin === value;
  } catch {
    return false;
  }
}

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const booleanFromString = z
  .enum(['true', 'false', '1', '0', ''])
  .optional()
  .transform((val) => val === 'true' || val === '1');

const optionalNonEmptyString = z
  .string()
  .optional()
  .transform((val) => {
    const trimmed = val?.trim();
    return trimmed ? trimmed : undefined;
  });

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    TRUST_PROXY: z.string().default('1'),

    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

    FRONTEND_URL: z
      .string()
      .transform(normalizeOrigin)
      .refine(isValidHttpOrigin, {
        message:
          'FRONTEND_URL must be an exact http(s) origin without a path or trailing slash (never "*")',
      }),

    API_PUBLIC_URL: z
      .string()
      .transform(normalizeOrigin)
      .refine(isValidHttpUrl, {
        message: 'API_PUBLIC_URL must be a valid http(s) URL',
      }),

    JWT_ACCESS_SECRET: z
      .string()
      .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),

    REFRESH_TOKEN_PEPPER: z
      .string()
      .min(32, 'REFRESH_TOKEN_PEPPER must be at least 32 characters'),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(30).default(7),

    EMAIL_VERIFY_SECRET: z
      .string()
      .min(32, 'EMAIL_VERIFY_SECRET must be at least 32 characters'),
    EMAIL_VERIFY_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(24),

    LOCAL_DOWNLOAD_SECRET: z
      .string()
      .min(32, 'LOCAL_DOWNLOAD_SECRET must be at least 32 characters'),

    COOKIE_NAME: z.string().min(1).default('afl_refresh'),
    COOKIE_SAMESITE: z.enum(['lax', 'none']).default('lax'),
    COOKIE_SECURE: booleanFromString,

    ADMIN_EMAIL: optionalNonEmptyString,
    ADMIN_PASSWORD: optionalNonEmptyString,
    ADMIN_NAME: optionalNonEmptyString,

    LEMON_API_KEY: optionalNonEmptyString,
    LEMON_STORE_ID: optionalNonEmptyString,
    LEMON_VARIANT_ID: optionalNonEmptyString,
    LEMON_WEBHOOK_SECRET: optionalNonEmptyString,
    LEMON_CURRENCY: z
      .string()
      .default('USD')
      .transform((val) => val.trim().toUpperCase())
      .refine((val) => /^[A-Z]{3}$/.test(val), {
        message: 'LEMON_CURRENCY must be a 3-letter ISO 4217 code (e.g. USD)',
      }),
    LEMON_MIN_CHARGE_CENTS: z.coerce.number().int().min(0).default(50),

    SMTP_HOST: optionalNonEmptyString,
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_SECURE: booleanFromString,
    SMTP_USER: optionalNonEmptyString,
    SMTP_PASS: optionalNonEmptyString,
    EMAIL_FROM: z.string().default('ApexFrontLabs <no-reply@apexfrontlabs.com>'),

    STORAGE_PROVIDER: z.enum(['local', 's3', 'r2']).default('local'),
    S3_REGION: z.string().default('auto'),
    S3_ENDPOINT: optionalNonEmptyString,
    S3_ACCESS_KEY_ID: optionalNonEmptyString,
    S3_SECRET_ACCESS_KEY: optionalNonEmptyString,
    S3_FORCE_PATH_STYLE: booleanFromString,
    S3_PUBLIC_BUCKET: optionalNonEmptyString,
    S3_PUBLIC_BASE_URL: optionalNonEmptyString.transform((val) =>
      val ? normalizeOrigin(val) : undefined
    ),
    S3_PRIVATE_BUCKET: optionalNonEmptyString,
  })
  .superRefine((data, ctx) => {
    const isProd = data.NODE_ENV === 'production';

    // Secure cookie required for SameSite=None and in production
    const effectiveSecure = isProd ? true : data.COOKIE_SECURE;
    if (data.COOKIE_SAMESITE === 'none' && !effectiveSecure) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE=true is required when COOKIE_SAMESITE=none',
      });
    }

    if (isProd) {
      if (!data.FRONTEND_URL.startsWith('https://')) {
        ctx.addIssue({
          code: 'custom',
          path: ['FRONTEND_URL'],
          message: 'FRONTEND_URL must use https:// in production',
        });
      }
      if (!data.API_PUBLIC_URL.startsWith('https://')) {
        ctx.addIssue({
          code: 'custom',
          path: ['API_PUBLIC_URL'],
          message: 'API_PUBLIC_URL must use https:// in production',
        });
      }

      if (data.STORAGE_PROVIDER === 'local') {
        ctx.addIssue({
          code: 'custom',
          path: ['STORAGE_PROVIDER'],
          message: 'STORAGE_PROVIDER must be "s3" or "r2" in production (local disk storage is dev-only)',
        });
      }

      if (!data.LEMON_WEBHOOK_SECRET) {
        ctx.addIssue({
          code: 'custom',
          path: ['LEMON_WEBHOOK_SECRET'],
          message: 'LEMON_WEBHOOK_SECRET is required in production',
        });
      }

      if (!data.ADMIN_EMAIL) {
        ctx.addIssue({
          code: 'custom',
          path: ['ADMIN_EMAIL'],
          message: 'ADMIN_EMAIL is required in production for lead notification alerts',
        });
      }
    }

    if (data.STORAGE_PROVIDER === 's3' || data.STORAGE_PROVIDER === 'r2') {
      const requiredS3Fields = [
        'S3_ACCESS_KEY_ID',
        'S3_SECRET_ACCESS_KEY',
        'S3_PUBLIC_BUCKET',
        'S3_PUBLIC_BASE_URL',
        'S3_PRIVATE_BUCKET',
      ];
      for (const field of requiredS3Fields) {
        if (!data[field]) {
          ctx.addIssue({
            code: 'custom',
            path: [field],
            message: `${field} is required when STORAGE_PROVIDER=${data.STORAGE_PROVIDER}`,
          });
        }
      }
      if (data.STORAGE_PROVIDER === 'r2' && !data.S3_ENDPOINT) {
        ctx.addIssue({
          code: 'custom',
          path: ['S3_ENDPOINT'],
          message: 'S3_ENDPOINT is required when STORAGE_PROVIDER=r2',
        });
      }
      if (data.S3_PUBLIC_BASE_URL && !isValidHttpUrl(data.S3_PUBLIC_BASE_URL)) {
        ctx.addIssue({
          code: 'custom',
          path: ['S3_PUBLIC_BASE_URL'],
          message: 'S3_PUBLIC_BASE_URL must be a valid http(s) URL',
        });
      }
    }
  });

function parseTrustProxy(value) {
  const trimmed = String(value ?? '0').trim().toLowerCase();
  if (trimmed === 'true') return true;
  if (trimmed === 'false' || trimmed === '') return false;
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  return trimmed;
}

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Environment configuration validation failed:');
  for (const issue of parsed.error.issues) {
    const key = issue.path.join('.') || 'ENV';
    console.error(`  - ${key}: ${issue.message}`);
  }
  process.exit(1);
}

const data = parsed.data;
const isProduction = data.NODE_ENV === 'production';

export const env = Object.freeze({
  ...data,
  isProduction,
  isDevelopment: data.NODE_ENV === 'development',
  isTest: data.NODE_ENV === 'test',
  TRUST_PROXY_VALUE: parseTrustProxy(data.TRUST_PROXY),
  COOKIE_SECURE_EFFECTIVE: isProduction ? true : data.COOKIE_SECURE,
  EMAIL_CONFIGURED: Boolean(data.SMTP_HOST && data.SMTP_USER && data.SMTP_PASS),
  LEMON_CONFIGURED: Boolean(
    data.LEMON_API_KEY &&
      data.LEMON_STORE_ID &&
      data.LEMON_VARIANT_ID &&
      data.LEMON_WEBHOOK_SECRET
  ),
  STORAGE_IS_CLOUD: data.STORAGE_PROVIDER === 's3' || data.STORAGE_PROVIDER === 'r2',
});
