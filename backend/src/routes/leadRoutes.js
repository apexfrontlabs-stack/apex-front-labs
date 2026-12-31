import { Router } from 'express';
import { z } from 'zod';
import {
  createLead,
  listLeads,
  updateLeadStatus,
  deleteLead,
} from '../controllers/leadController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { leadLimiter } from '../middleware/rateLimit.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import { asyncHandler } from '../utils/errors.js';
import { emailSchema } from '../utils/validators.js';

const router = Router();

const idParamSchema = z.object({ id: z.string().trim().min(1).max(128) });

const createLeadSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: emailSchema,
  company: z.string().trim().max(160).optional().nullable(),
  serviceTier: z.string().trim().min(2).max(120),
  templateSlug: z.string().trim().max(120).optional().nullable(),
  templateTitle: z.string().trim().max(160).optional().nullable(),
  budget: z.string().trim().min(1).max(100),
  message: z.string().trim().min(5).max(5000),
});

const updateLeadStatusSchema = z.object({
  status: z.enum(['New', 'Contacted', 'In Progress', 'Won', 'Closed']),
});

router.post('/leads', leadLimiter, validateBody(createLeadSchema), asyncHandler(createLead));
router.get('/admin/leads', requireAuth, requireAdmin, asyncHandler(listLeads));
router.patch(
  '/admin/leads/:id',
  requireAuth,
  requireAdmin,
  validateParams(idParamSchema),
  validateBody(updateLeadStatusSchema),
  asyncHandler(updateLeadStatus)
);
router.delete(
  '/admin/leads/:id',
  requireAuth,
  requireAdmin,
  validateParams(idParamSchema),
  asyncHandler(deleteLead)
);

export default router;
