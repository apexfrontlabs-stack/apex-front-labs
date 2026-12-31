import { Router } from 'express';
import multer from 'multer';
import { uploadImage, uploadZip } from '../controllers/uploadController.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { asyncHandler } from '../utils/errors.js';

const router = Router();

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
    files: 1,
  },
});

const zipUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50 MB
    files: 1,
  },
});

router.post(
  '/admin/uploads/image',
  requireAuth,
  requireAdmin,
  imageUpload.single('file'),
  asyncHandler(uploadImage)
);

router.post(
  '/admin/uploads/zip',
  requireAuth,
  requireAdmin,
  zipUpload.single('file'),
  asyncHandler(uploadZip)
);

export default router;
