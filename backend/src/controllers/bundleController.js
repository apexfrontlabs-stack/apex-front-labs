import crypto from 'node:crypto';
import { prisma } from '../config/prisma.js';
import { badRequest, notFound } from '../utils/errors.js';
import { dollarsToCents } from '../utils/money.js';
import { serializeBundle } from '../utils/serializers.js';
import { slugify } from '../utils/slug.js';

async function generateUniqueBundleSlug(name, providedSlug) {
  const base = slugify(providedSlug || name) || `bundle-${crypto.randomBytes(3).toString('hex')}`;
  const existing = await prisma.bundle.findUnique({ where: { slug: base }, select: { id: true } });
  if (!existing) return base;
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}

async function assertTemplatesExist(templateIds) {
  const uniqueIds = [...new Set(templateIds)];
  const found = await prisma.template.findMany({
    where: { id: { in: uniqueIds }, deletedAt: null },
    select: { id: true },
  });
  if (found.length !== uniqueIds.length) {
    throw badRequest(
      'One or more selected templates do not exist.',
      { templateIds: 'All templateIds must reference existing, non-deleted templates.' }
    );
  }
  return uniqueIds;
}

export async function listBundles(req, res) {
  const isAdmin = req.user?.role === 'ADMIN';
  const includeInactive = isAdmin && req.query.includeInactive === 'true';

  const bundles = await prisma.bundle.findMany({
    where: includeInactive ? {} : { isActive: true },
    include: {
      templates: {
        where: { deletedAt: null },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.status(200).json(bundles.map(serializeBundle));
}

export async function createBundle(req, res) {
  const { name, slug, description, templateIds, price, isActive } = req.body;
  const validTemplateIds = await assertTemplatesExist(templateIds);
  const finalSlug = await generateUniqueBundleSlug(name, slug);

  const bundle = await prisma.bundle.create({
    data: {
      name,
      slug: finalSlug,
      description,
      price: dollarsToCents(price),
      isActive,
      templates: {
        connect: validTemplateIds.map((id) => ({ id })),
      },
    },
    include: {
      templates: {
        where: { deletedAt: null },
      },
    },
  });

  res.status(201).json(serializeBundle(bundle));
}

export async function updateBundle(req, res) {
  const existing = await prisma.bundle.findUnique({
    where: { id: req.params.id },
    select: { id: true },
  });
  if (!existing) {
    throw notFound('Bundle not found.');
  }

  const { name, slug, description, templateIds, price, isActive } = req.body;
  const updateData = {};

  if (name !== undefined) updateData.name = name;
  if (slug !== undefined) updateData.slug = slug;
  if (description !== undefined) updateData.description = description;
  if (price !== undefined) updateData.price = dollarsToCents(price);
  if (isActive !== undefined) updateData.isActive = isActive;

  if (templateIds !== undefined) {
    const validTemplateIds = await assertTemplatesExist(templateIds);
    updateData.templates = {
      set: validTemplateIds.map((id) => ({ id })),
    };
  }

  const updated = await prisma.bundle.update({
    where: { id: existing.id },
    data: updateData,
    include: {
      templates: {
        where: { deletedAt: null },
      },
    },
  });

  res.status(200).json(serializeBundle(updated));
}

export async function deleteBundle(req, res) {
  const existing = await prisma.bundle.findUnique({
    where: { id: req.params.id },
    select: { id: true },
  });
  if (!existing) {
    throw notFound('Bundle not found.');
  }

  await prisma.bundle.delete({
    where: { id: existing.id },
  });

  res.status(200).json({ ok: true });
}
