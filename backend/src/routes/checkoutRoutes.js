import { Router } from 'express';
import { z } from 'zod';
import { createSession } from '../controllers/checkoutController.js';
import { requireAuth } from '../middleware/auth.js';
import { checkoutLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/errors.js';

const router = Router();

const checkoutSchema = z.object({
  itemType: z.enum(['template', 'bundle']),
  itemId: z.string().trim().min(1).max(128),
  licenseType: z.enum(['standard', 'extended']),
  couponCode: z.string().trim().max(40).optional().nullable(),
});

router.post(
  '/sessions',
  requireAuth,
  checkoutLimiter,
  validateBody(checkoutSchema),
  asyncHandler(createSession)
);

export default router;
