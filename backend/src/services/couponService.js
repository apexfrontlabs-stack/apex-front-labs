import { prisma } from '../config/prisma.js';
import { calculateDiscountCents } from '../utils/money.js';

export function normalizeCouponCode(code) {
  return String(code ?? '').trim().toUpperCase();
}

export async function evaluateCoupon({ code, subtotalCents, db = prisma }) {
  const normalizedCode = normalizeCouponCode(code);
  if (!normalizedCode) {
    return { valid: false, reason: 'Coupon code is required.' };
  }

  const coupon = await db.coupon.findUnique({
    where: { code: normalizedCode },
  });

  if (!coupon) {
    return { valid: false, reason: 'Coupon code not found.' };
  }

  if (!coupon.isActive) {
    return { valid: false, reason: 'This coupon is no longer active.' };
  }

  if (coupon.expiresAt && coupon.expiresAt <= new Date()) {
    return { valid: false, reason: 'This coupon has expired.' };
  }

  if (coupon.usedCount >= coupon.maxUses) {
    return { valid: false, reason: 'This coupon has reached its usage limit.' };
  }

  const discountCents = calculateDiscountCents(subtotalCents, coupon.discountPercent);
  const totalCents = Math.max(0, subtotalCents - discountCents);

  return {
    valid: true,
    coupon,
    discountPercent: coupon.discountPercent,
    discountCents,
    totalCents,
  };
}
