import { Router } from 'express';
import { z } from 'zod';
import {
  listBundles,
  createBundle,
  updateBundle,
  deleteBundle,
} from '../controllers/bundleController.js';
import { optionalAuth, requireAuth, requireAdmin } from '../middleware/auth.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import { asyncHandler } from '../utils/errors.js';
import { nonNegativeMoneySchema, slugSchema } from '../utils/validators.js';

const router = Router();

const idParamSchema = z.object({ id: z.string().trim().min(1).max(128) });

const createBundleSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: slugSchema.optional(),
  description: z.string().trim().max(4000).default(''),
  templateIds: z.array(z.string().trim().min(1).max(128)).min(1).max(50),
  price: nonNegativeMoneySchema,
  isActive: z.boolean().default(true),
});

const updateBundleSchema = createBundleSchema.partial();

router.get('/bundles', optionalAuth, asyncHandler(listBundles));

router.post(
  '/admin/bundles',
  requireAuth,
  requireAdmin,
  validateBody(createBundleSchema),
  asyncHandler(createBundle)
);

router.put(
  '/admin/bundles/:id',
  requireAuth,
  requireAdmin,
  validateParams(idParamSchema),
  validateBody(updateBundleSchema),
  asyncHandler(updateBundle)
);

router.delete(
  '/admin/bundles/:id',
  requireAuth,
  requireAdmin,
  validateParams(idParamSchema),
  asyncHandler(deleteBundle)
);

export default router;
