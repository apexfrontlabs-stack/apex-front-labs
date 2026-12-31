import { Router } from 'express';
import { z } from 'zod';
import {
  listMyLicenses,
  listAllLicenses,
  getDownloadUrl,
  serveLocalSignedDownload,
} from '../controllers/downloadController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validateParams } from '../middleware/validate.js';
import { asyncHandler } from '../utils/errors.js';

const router = Router();

const licenseIdParamSchema = z.object({
  licenseId: z.string().trim().min(1).max(128),
});

const localTokenParamSchema = z.object({
  token: z.string().trim().min(1).max(2048),
});

router.get('/account/licenses', requireAuth, asyncHandler(listMyLicenses));
router.get('/admin/licenses', requireAuth, requireAdmin, asyncHandler(listAllLicenses));

// Development-only expiring signed download endpoint
router.get(
  '/downloads/local/:token',
  validateParams(localTokenParamSchema),
  asyncHandler(serveLocalSignedDownload)
);

router.get(
  '/downloads/:licenseId',
  requireAuth,
  validateParams(licenseIdParamSchema),
  asyncHandler(getDownloadUrl)
);

export default router;
