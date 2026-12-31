import { z } from 'zod';

export function isSafeHttpUrl(value) {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeLinkUrl(value) {
  if (!value) return true;
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  return isSafeHttpUrl(value);
}

export const safeHttpUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(isSafeHttpUrl, { message: 'URL must use http:// or https://' });

export const safeLinkUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(isSafeLinkUrl, {
    message: 'Link URL must be a relative path or an http:// / https:// URL',
  });

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Please provide a valid email address').max(254));

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Slug must be at least 2 characters')
  .max(120, 'Slug must be at most 120 characters')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug may only contain lowercase letters, numbers, and hyphens');

export const nonNegativeMoneySchema = z
  .number({ error: 'Price must be a number' })
  .finite('Price must be a finite number')
  .min(0, 'Price cannot be negative')
  .max(100000, 'Price exceeds maximum allowed value');

export const imageInputSchema = z.object({
  id: z.string().trim().min(1).max(128),
  url: safeHttpUrlSchema,
  name: z.string().trim().min(1).max(255),
  mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
  size: z.number().int().min(1).max(5 * 1024 * 1024),
});

export const zipFileRefSchema = z.object({
  id: z.string().trim().min(1).max(128),
  name: z.string().trim().min(1).max(255).optional(),
  mimeType: z.string().trim().max(128).optional(),
  size: z.number().int().min(1).max(50 * 1024 * 1024).optional(),
  uploadedAt: z.string().optional(),
  url: z.string().nullable().optional(),
});
