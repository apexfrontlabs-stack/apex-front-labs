import { Router } from 'express';
import { z } from 'zod';
import {
  listTemplates,
  getTemplateBySlug,
  createTemplate,
  updateTemplate,
  deleteTemplate,
} from '../controllers/templateController.js';
import { optionalAuth, requireAuth, requireAdmin } from '../middleware/auth.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import { asyncHandler } from '../utils/errors.js';
import {
  imageInputSchema,
  nonNegativeMoneySchema,
  safeHttpUrlSchema,
  slugSchema,
  zipFileRefSchema,
} from '../utils/validators.js';

const router = Router();

const idParamSchema = z.object({ id: z.string().trim().min(1).max(128) });
const slugParamSchema = z.object({ slug: slugSchema });

const createTemplateSchema = z.object({
  title: z.string().trim().min(2).max(160),
  slug: slugSchema,
  tagline: z.string().trim().min(2).max(240),
  description: z.string().trim().max(10000).default(''),
  category: z.string().trim().min(1).max(80).default('SaaS'),
  version: z.string().trim().min(1).max(32).default('1.0.0'),
  priceStandard: nonNegativeMoneySchema,
  priceExtended: nonNegativeMoneySchema,
  demoUrl: safeHttpUrlSchema.nullable().optional(),
  stack: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  languages: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  features: z.array(z.string().trim().min(1).max(200)).max(50).default([]),
  images: z.array(imageInputSchema).max(10, 'Maximum of 10 images allowed').default([]),
  coverImageId: z.string().trim().max(128).nullable().optional(),
  zipFile: zipFileRefSchema.nullable().optional(),
  isPublished: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
});

const updateTemplateSchema = createTemplateSchema.partial();

router.get('/templates', optionalAuth, asyncHandler(listTemplates));
router.get(
  '/templates/:slug',
  optionalAuth,
  validateParams(slugParamSchema),
  asyncHandler(getTemplateBySlug)
);

router.post(
  '/admin/templates',
  requireAuth,
  requireAdmin,
  validateBody(createTemplateSchema),
  asyncHandler(createTemplate)
);

router.put(
  '/admin/templates/:id',
  requireAuth,
  requireAdmin,
  validateParams(idParamSchema),
  validateBody(updateTemplateSchema),
  asyncHandler(updateTemplate)
);

router.delete(
  '/admin/templates/:id',
  requireAuth,
  requireAdmin,
  validateParams(idParamSchema),
  asyncHandler(deleteTemplate)
);

export default router;
