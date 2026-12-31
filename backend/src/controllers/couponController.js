import { prisma } from '../config/prisma.js';
import { notFound } from '../utils/errors.js';
import { centsToDollars, dollarsToCents } from '../utils/money.js';
import { serializeCoupon } from '../utils/serializers.js';
import { evaluateCoupon, normalizeCouponCode } from '../services/couponService.js';
import { resolvePurchasableItem } from '../services/checkoutService.js';

export async function validateCoupon(req, res) {
  const { code, subtotal, itemType, itemId, licenseType } = req.body;

  let subtotalCents;
  if (itemType && itemId) {
    // Prefer authoritative DB pricing whenever item reference is provided
    const item = await resolvePurchasableItem({
      itemType,
      itemId,
      licenseType: licenseType || 'standard',
    });
    subtotalCents = item.subtotalCents;
  } else {
    // Display-only estimate for API contract compatibility; checkout always recomputes from DB
    subtotalCents = dollarsToCents(subtotal ?? 0);
  }

  const result = await evaluateCoupon({ code, subtotalCents });

  if (!result.valid) {
    res.status(200).json({
      valid: false,
      error: result.reason,
    });
    return;
  }

  res.status(200).json({
    valid: true,
    coupon: {
      code: result.coupon.code,
      discountPercent: result.discountPercent,
    },
    discountPercent: result.discountPercent,
    discountAmount: centsToDollars(result.discountCents),
    total: centsToDollars(result.totalCents),
  });
}

export async function listCoupons(_req, res) {
  const coupons = await prisma.coupon.findMany({
    orderBy: { createdAt: 'desc' },
  });
  res.status(200).json(coupons.map(serializeCoupon));
}

export async function createCoupon(req, res) {
  const { code, discountPercent, maxUses, expiresAt, isActive } = req.body;

  const created = await prisma.coupon.create({
    data: {
      code: normalizeCouponCode(code),
      discountPercent,
      maxUses,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      isActive,
    },
  });

  res.status(201).json(serializeCoupon(created));
}

export async function updateCoupon(req, res) {
  const existing = await prisma.coupon.findUnique({
    where: { id: req.params.id },
    select: { id: true },
  });
  if (!existing) {
    throw notFound('Coupon not found.');
  }

  const { code, discountPercent, maxUses, expiresAt, isActive } = req.body;
  const updateData = {};

  if (code !== undefined) updateData.code = normalizeCouponCode(code);
  if (discountPercent !== undefined) updateData.discountPercent = discountPercent;
  if (maxUses !== undefined) updateData.maxUses = maxUses;
  if (expiresAt !== undefined) updateData.expiresAt = expiresAt ? new Date(expiresAt) : null;
  if (isActive !== undefined) updateData.isActive = isActive;

  const updated = await prisma.coupon.update({
    where: { id: existing.id },
    data: updateData,
  });

  res.status(200).json(serializeCoupon(updated));
}

export async function deleteCoupon(req, res) {
  const existing = await prisma.coupon.findUnique({
    where: { id: req.params.id },
    select: { id: true },
  });
  if (!existing) {
    throw notFound('Coupon not found.');
  }

  await prisma.coupon.delete({
    where: { id: existing.id },
  });

  res.status(200).json({ ok: true });
}
