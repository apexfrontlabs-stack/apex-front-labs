import { Router } from 'express';
import { z } from 'zod';
import { listOrders, manualGrantOrder } from '../controllers/orderController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { asyncHandler } from '../utils/errors.js';
import { emailSchema } from '../utils/validators.js';

const router = Router();

const manualGrantSchema = z.object({
  email: emailSchema,
  templateId: z.string().trim().min(1).max(128),
  licenseType: z.enum(['standard', 'extended']),
  notes: z.string().trim().max(1000).optional().nullable(),
});

router.get('/admin/orders', requireAuth, requireAdmin, asyncHandler(listOrders));
router.post(
  '/admin/orders/manual-grant',
  requireAuth,
  requireAdmin,
  validateBody(manualGrantSchema),
  asyncHandler(manualGrantOrder)
);

export default router;
