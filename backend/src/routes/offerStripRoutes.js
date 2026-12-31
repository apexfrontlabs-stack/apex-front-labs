import { Router } from 'express';
import { z } from 'zod';
import { getOfferStrip, updateOfferStrip } from '../controllers/offerStripController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/errors.js';
import { safeLinkUrlSchema } from '../utils/validators.js';

const router = Router();

const offerStripSchema = z.object({
  isActive: z.boolean(),
  badge: z.string().trim().max(60),
  text: z.string().trim().min(1, 'Offer text is required').max(300),
  couponCode: z.string().trim().max(40).nullable().optional(),
  linkText: z.string().trim().max(80).nullable().optional(),
  linkUrl: safeLinkUrlSchema.nullable().optional(),
});

router.get('/offer-strip', asyncHandler(getOfferStrip));
router.put(
  '/admin/offer-strip',
  requireAuth,
  requireAdmin,
  validateBody(offerStripSchema),
  asyncHandler(updateOfferStrip)
);

export default router;
