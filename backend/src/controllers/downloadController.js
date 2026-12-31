import { prisma } from '../config/prisma.js';
import {
  createZipDownloadUrl,
  resolveLocalPrivateDownload,
  sanitizeDownloadFilename,
} from '../config/storage.js';
import { forbidden, notFound } from '../utils/errors.js';
import { serializeLicense } from '../utils/serializers.js';
import { slugify } from '../utils/slug.js';

export async function listMyLicenses(req, res) {
  // Strictly scoped to verified userId ownership; pre-verification grants link on verify-email
  const licenses = await prisma.license.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: 'desc' },
  });
  res.status(200).json(licenses.map(serializeLicense));
}

export async function listAllLicenses(_req, res) {
  const licenses = await prisma.license.findMany({
    orderBy: { createdAt: 'desc' },
  });
  res.status(200).json(licenses.map(serializeLicense));
}

export async function getDownloadUrl(req, res) {
  const license = await prisma.license.findUnique({
    where: { id: req.params.licenseId },
    include: {
      template: {
        select: {
          id: true,
          slug: true,
          version: true,
          zipFile: true,
        },
      },
    },
  });

  if (!license) {
    throw notFound('License not found.');
  }

  const isAdmin = req.user.role === 'ADMIN';
  const isOwner = Boolean(license.userId && license.userId === req.user.id);

  if (!isAdmin && !isOwner) {
    throw forbidden('You do not have access to this license.', 'LICENSE_ACCESS_DENIED');
  }

  if (license.status !== 'active') {
    throw forbidden('This license has been revoked.', 'LICENSE_REVOKED');
  }

  const zipKey = license.template?.zipFile?.key;
  if (!zipKey) {
    throw notFound('Download archive is not available for this template.', 'ARCHIVE_NOT_FOUND');
  }

  const fallbackFilename = `${slugify(license.template.slug || license.templateTitle)}-v${license.template.version || '1.0.0'}.zip`;
  const filename = sanitizeDownloadFilename(
    license.template.zipFile.name || fallbackFilename,
    fallbackFilename
  );

  const signed = await createZipDownloadUrl({
    key: zipKey,
    filename,
  });

  await prisma.license.update({
    where: { id: license.id },
    data: { downloadCount: { increment: 1 } },
  });

  res.status(200).json({
    url: signed.url,
    filename: signed.filename,
    revokeAfter: false,
  });
}

export async function serveLocalSignedDownload(req, res) {
  const { filePath, filename } = await resolveLocalPrivateDownload(req.params.token);

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  res.sendFile(filePath);
}
