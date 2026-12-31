import { prisma } from '../config/prisma.js';
import { badRequest, notFound } from '../utils/errors.js';
import { dollarsToCents } from '../utils/money.js';
import { serializeTemplate } from '../utils/serializers.js';

function assertPublishRequirements({ isPublished, images, coverImageId, zipFile }) {
  if (!isPublished) return;

  const fieldErrors = {};
  if (!Array.isArray(images) || images.length === 0) {
    fieldErrors.images = 'At least one image is required to publish a template.';
  }
  if (!coverImageId || !images?.some((img) => img.id === coverImageId)) {
    fieldErrors.coverImageId = 'A valid coverImageId matching one of the images is required to publish.';
  }
  if (!zipFile || !zipFile.key) {
    fieldErrors.zipFile = 'A valid uploaded .zip package is required to publish a template.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    throw badRequest(
      'Cannot publish template until required media and package files are attached.',
      fieldErrors,
      'PUBLISH_REQUIREMENTS_NOT_MET'
    );
  }
}

async function resolveServerZipFile(zipInput, existingZip = null) {
  if (zipInput === undefined) return existingZip;
  if (zipInput === null) return null;

  // Keep existing zip reference intact when editing template metadata
  if (existingZip && existingZip.id === zipInput.id && existingZip.key) {
    return existingZip;
  }

  const asset = await prisma.uploadedAsset.findUnique({
    where: { id: zipInput.id },
  });

  if (!asset || asset.kind !== 'zip') {
    throw badRequest(
      'Referenced .zip upload was not found.',
      { zipFile: 'Upload a valid .zip file first.' },
      'INVALID_ZIP_REFERENCE'
    );
  }

  return {
    id: asset.id,
    key: asset.key,
    name: asset.name,
    mimeType: asset.mimeType,
    size: asset.size,
    uploadedAt: asset.createdAt.toISOString(),
  };
}

export async function listTemplates(req, res) {
  const isAdmin = req.user?.role === 'ADMIN';
  const includeDrafts = isAdmin && req.query.includeDrafts === 'true';

  const templates = await prisma.template.findMany({
    where: {
      deletedAt: null,
      ...(includeDrafts ? {} : { isPublished: true }),
    },
    orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
  });

  res.status(200).json(templates.map(serializeTemplate));
}

export async function getTemplateBySlug(req, res) {
  const isAdmin = req.user?.role === 'ADMIN';
  const includeDrafts = isAdmin && req.query.includeDrafts === 'true';

  const template = await prisma.template.findFirst({
    where: {
      slug: req.params.slug,
      deletedAt: null,
      ...(includeDrafts ? {} : { isPublished: true }),
    },
  });

  if (!template) {
    throw notFound('Template not found.');
  }

  res.status(200).json(serializeTemplate(template));
}

export async function createTemplate(req, res) {
  const data = req.body;
  const resolvedZip = await resolveServerZipFile(data.zipFile, null);

  assertPublishRequirements({
    isPublished: data.isPublished,
    images: data.images,
    coverImageId: data.coverImageId,
    zipFile: resolvedZip,
  });

  const created = await prisma.template.create({
    data: {
      title: data.title,
      slug: data.slug,
      tagline: data.tagline,
      description: data.description,
      category: data.category,
      version: data.version,
      priceStandard: dollarsToCents(data.priceStandard),
      priceExtended: dollarsToCents(data.priceExtended),
      demoUrl: data.demoUrl || null,
      stack: data.stack,
      languages: data.languages,
      features: data.features,
      images: data.images,
      coverImageId: data.coverImageId || null,
      zipFile: resolvedZip,
      isPublished: data.isPublished,
      isFeatured: data.isFeatured,
      authorId: req.user.id,
    },
  });

  res.status(201).json(serializeTemplate(created));
}

export async function updateTemplate(req, res) {
  const existing = await prisma.template.findFirst({
    where: { id: req.params.id, deletedAt: null },
  });
  if (!existing) {
    throw notFound('Template not found.');
  }

  const data = req.body;
  const existingImages = Array.isArray(existing.images) ? existing.images : [];
  const nextImages = data.images !== undefined ? data.images : existingImages;
  const nextCoverImageId =
    data.coverImageId !== undefined ? data.coverImageId : existing.coverImageId;
  const nextZipFile = await resolveServerZipFile(data.zipFile, existing.zipFile);
  const nextIsPublished =
    data.isPublished !== undefined ? data.isPublished : existing.isPublished;

  assertPublishRequirements({
    isPublished: nextIsPublished,
    images: nextImages,
    coverImageId: nextCoverImageId,
    zipFile: nextZipFile,
  });

  const updatePayload = {};
  if (data.title !== undefined) updatePayload.title = data.title;
  if (data.slug !== undefined) updatePayload.slug = data.slug;
  if (data.tagline !== undefined) updatePayload.tagline = data.tagline;
  if (data.description !== undefined) updatePayload.description = data.description;
  if (data.category !== undefined) updatePayload.category = data.category;
  if (data.version !== undefined) updatePayload.version = data.version;
  if (data.priceStandard !== undefined) updatePayload.priceStandard = dollarsToCents(data.priceStandard);
  if (data.priceExtended !== undefined) updatePayload.priceExtended = dollarsToCents(data.priceExtended);
  if (data.demoUrl !== undefined) updatePayload.demoUrl = data.demoUrl || null;
  if (data.stack !== undefined) updatePayload.stack = data.stack;
  if (data.languages !== undefined) updatePayload.languages = data.languages;
  if (data.features !== undefined) updatePayload.features = data.features;
  if (data.images !== undefined) updatePayload.images = nextImages;
  if (data.coverImageId !== undefined) updatePayload.coverImageId = nextCoverImageId || null;
  if (data.zipFile !== undefined) updatePayload.zipFile = nextZipFile;
  if (data.isPublished !== undefined) updatePayload.isPublished = nextIsPublished;
  if (data.isFeatured !== undefined) updatePayload.isFeatured = data.isFeatured;

  const updated = await prisma.template.update({
    where: { id: existing.id },
    data: updatePayload,
  });

  res.status(200).json(serializeTemplate(updated));
}

export async function deleteTemplate(req, res) {
  const existing = await prisma.template.findFirst({
    where: { id: req.params.id, deletedAt: null },
    select: { id: true },
  });
  if (!existing) {
    throw notFound('Template not found.');
  }

  const licenseCount = await prisma.license.count({
    where: { templateId: existing.id },
  });

  if (licenseCount > 0) {
    // Soft delete templates with issued licenses so buyers retain downloads
    await prisma.template.update({
      where: { id: existing.id },
      data: {
        deletedAt: new Date(),
        isPublished: false,
      },
    });
  } else {
    await prisma.template.delete({
      where: { id: existing.id },
    });
  }

  res.status(200).json({ ok: true });
}
