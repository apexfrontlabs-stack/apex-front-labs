export function dollarsToCents(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    throw new TypeError('Money amount must be a finite number.');
  }
  return Math.round(amount * 100);
}

export function centsToDollars(cents) {
  if (typeof cents !== 'number' || !Number.isFinite(cents)) {
    return 0;
  }
  return Math.round(cents) / 100;
}

export function calculateDiscountCents(subtotalCents, discountPercent) {
  if (subtotalCents <= 0 || discountPercent <= 0) return 0;
  const clamped = Math.min(100, Math.max(0, Math.floor(discountPercent)));
  return Math.min(subtotalCents, Math.round((subtotalCents * clamped) / 100));
}
