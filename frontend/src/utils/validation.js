import {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  MAX_ZIP_SIZE_BYTES,
} from './constants';

export function isValidEmail(email) {
  const value = String(email ?? '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
}

/**
 * Validates external or relative URLs strictly to prevent javascript:, data:, vbscript:, etc.
 */
export function isSafeHttpUrl(rawUrl, { allowRelative = false } = {}) {
  const value = String(rawUrl ?? '').trim();
  if (!value) return false;
  if (allowRelative && value.startsWith('/') && !value.startsWith('//')) {
    return true;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeHref(rawUrl, { allowRelative = true, fallback = '#' } = {}) {
  const value = String(rawUrl ?? '').trim();
  if (!value) return fallback;
  if (value.startsWith('idb://')) return fallback;
  if (allowRelative && value.startsWith('/') && !value.startsWith('//')) {
    return value;
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function validateImageFile(file) {
  if (!file) return 'No file selected.';
  const lowerName = (file.name || '').toLowerCase();
  const hasValidExt = ALLOWED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasValidType = !file.type || ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase());

  if (!hasValidExt || !hasValidType) {
    return `Unsupported image format for "${file.name}". Upload WebP, PNG, or JPG files only.`;
  }
  if (file.size === 0) {
    return `"${file.name}" is empty.`;
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return `"${file.name}" exceeds the 5 MB image limit.`;
  }
  return null;
}

export function validateZipFile(file) {
  if (!file) return 'No archive selected.';
  const lowerName = (file.name || '').toLowerCase();
  const allowedZipTypes = [
    '',
    'application/zip',
    'application/x-zip-compressed',
    'application/octet-stream',
    'multipart/x-zip',
  ];
  if (!lowerName.endsWith('.zip')) {
    return `"${file.name}" must be a .zip archive.`;
  }
  if (!allowedZipTypes.includes((file.type || '').toLowerCase())) {
    return `Unsupported MIME type for "${file.name}". Upload a standard .zip archive.`;
  }
  if (file.size === 0) {
    return `"${file.name}" is empty.`;
  }
  if (file.size > MAX_ZIP_SIZE_BYTES) {
    return `"${file.name}" exceeds the 50 MB archive limit.`;
  }
  return null;
}

export function isCouponExpired(coupon) {
  if (!coupon?.expiresAt) return false;
  const end = new Date(coupon.expiresAt);
  if (Number.isNaN(end.getTime())) return false;
  // Treat date-only YYYY-MM-DD as end of day UTC
  if (/^\d{4}-\d{2}-\d{2}$/.test(coupon.expiresAt)) {
    end.setUTCHours(23, 59, 59, 999);
  }
  return Date.now() > end.getTime();
}

export function isCouponExhausted(coupon) {
  if (coupon?.maxUses == null || coupon.maxUses === '') return false;
  return Number(coupon.usedCount ?? 0) >= Number(coupon.maxUses);
}

export function getTemplateFeatures(template) {
  const features = [];
  const langs = Array.isArray(template?.languages) ? template.languages : [];
  if (langs.some((l) => l.toLowerCase().includes('rtl'))) {
    features.push('rtl');
  }
  if (langs.length >= 5) {
    features.push('5lang');
  }
  if (template?.supportsDarkMode !== false) {
    features.push('dark');
  }
  if (Number(template?.priceStandard ?? 0) === 0) {
    features.push('free');
  }
  return features;
}

export function getWhatsAppHref() {
  const raw = String(import.meta.env.VITE_WHATSAPP_NUMBER ?? '').replace(/[^\d]/g, '');
  if (!raw || raw.length < 7) return null;
  const text = encodeURIComponent(
    'Hi ApexFrontLabs, I would like to discuss a custom backend project.'
  );
  return `https://wa.me/${raw}?text=${text}`;
}
