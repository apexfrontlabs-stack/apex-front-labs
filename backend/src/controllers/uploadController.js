import path from 'node:path';
import { prisma } from '../config/prisma.js';
import { uploadPublicImage, uploadPrivateZip } from '../config/storage.js';
import { badRequest } from '../utils/errors.js';
import { detectImageType, isValidZipBuffer } from '../utils/magicBytes.js';

const ALLOWED_ZIP_MIMES = new Set([
  'application/zip',
  'application/x-zip-compressed',
  'application/octet-stream',
]);

function sanitizeDisplayFilename(originalname, fallback) {
  const base = path.basename(String(originalname || fallback));
  const cleaned = base.replace(/[^\w.\- ]/g, '_').trim();
  return cleaned ? cleaned.slice(0, 200) : fallback;
}

export async function uploadImage(req, res) {
  if (!req.file) {
    throw badRequest('An image file is required in the "file" field.', {
      file: 'Missing image upload.',
    });
  }

  const detected = detectImageType(req.file.buffer);
  if (!detected) {
    throw badRequest(
      'Invalid image file. Only WebP, PNG, and JPG images are allowed.',
      { file: 'File contents do not match a supported image format.' },
      'INVALID_FILE_TYPE'
    );
  }

  const safeName = sanitizeDisplayFilename(req.file.originalname, `image.${detected.ext}`);
  const stored = await uploadPublicImage({
    buffer: req.file.buffer,
    mimeType: detected.mimeType,
    ext: detected.ext,
  });

  await prisma.uploadedAsset.create({
    data: {
      id: stored.id,
      kind: 'image',
      key: stored.key,
      url: stored.url,
      name: safeName,
      mimeType: detected.mimeType,
      size: req.file.size,
      uploadedById: req.user.id,
    },
  });

  res.status(201).json({
    id: stored.id,
    url: stored.url,
    name: safeName,
    mimeType: detected.mimeType,
    size: req.file.size,
  });
}

export async function uploadZip(req, res) {
  if (!req.file) {
    throw badRequest('A .zip file is required in the "file" field.', {
      file: 'Missing .zip upload.',
    });
  }

  const originalName = sanitizeDisplayFilename(req.file.originalname, 'template.zip');
  const hasZipExt = originalName.toLowerCase().endsWith('.zip');
  const hasAllowedMime = ALLOWED_ZIP_MIMES.has(String(req.file.mimetype || '').toLowerCase());

  if (!hasZipExt || !hasAllowedMime || !isValidZipBuffer(req.file.buffer)) {
    throw badRequest(
      'Invalid archive file. Only valid .zip archives are allowed.',
      { file: 'File must be a valid .zip archive.' },
      'INVALID_FILE_TYPE'
    );
  }

  const stored = await uploadPrivateZip({
    buffer: req.file.buffer,
    mimeType: 'application/zip',
  });

  const asset = await prisma.uploadedAsset.create({
    data: {
      id: stored.id,
      kind: 'zip',
      key: stored.key,
      url: null,
      name: originalName,
      mimeType: 'application/zip',
      size: req.file.size,
      uploadedById: req.user.id,
    },
  });

  // Never expose internal storage keys in API responses
  res.status(201).json({
    id: asset.id,
    url: null,
    name: asset.name,
    mimeType: asset.mimeType,
    size: asset.size,
    uploadedAt: asset.createdAt.toISOString(),
  });
}
