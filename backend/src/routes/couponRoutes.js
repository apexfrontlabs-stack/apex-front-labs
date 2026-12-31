import { Router } from 'express';
import { z } from 'zod';
import {
  validateCoupon,
  listCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
} from '../controllers/couponController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { couponLimiter } from '../middleware/rateLimit.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import { asyncHandler } from '../utils/errors.js';
import { nonNegativeMoneySchema } from '../utils/validators.js';

const router = Router();

const idParamSchema = z.object({ id: z.string().trim().min(1).max(128) });

const validateCouponSchema = z.object({
  code: z.string().trim().min(1, 'Coupon code is required').max(40),
  subtotal: nonNegativeMoneySchema.optional(),
  itemType: z.enum(['template', 'bundle']).optional(),
  itemId: z.string().trim().min(1).max(128).optional(),
  licenseType: z.enum(['standard', 'extended']).optional(),
});

const couponCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, 'Code may only contain letters, numbers, hyphens, and underscores'),
  discountPercent: z.number().int().min(1).max(100),
  maxUses: z.number().int().min(1).max(1000000).default(100),
  expiresAt: z.iso.datetime({ offset: true }).or(z.iso.datetime()).nullable().optional(),
  isActive: z.boolean().default(true),
});

const couponUpdateSchema = couponCreateSchema.partial();

router.post(
  '/coupons/validate',
  couponLimiter,
  validateBody(validateCouponSchema),
  asyncHandler(validateCoupon)
);

router.get('/admin/coupons', requireAuth, requireAdmin, asyncHandler(listCoupons));
router.post(
  '/admin/coupons',
  requireAuth,
  requireAdmin,
  validateBody(couponCreateSchema),
  asyncHandler(createCoupon)
);
router.put(
  '/admin/coupons/:id',
  requireAuth,
  requireAdmin,
  validateParams(idParamSchema),
  validateBody(couponUpdateSchema),
  asyncHandler(updateCoupon)
);
router.delete(
  '/admin/coupons/:id',
  requireAuth,
  requireAdmin,
  validateParams(idParamSchema),
  asyncHandler(deleteCoupon)
);

export default router;
