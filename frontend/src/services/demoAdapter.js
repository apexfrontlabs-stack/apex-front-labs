import {
  DEFAULT_LAUNCH_COUPON,
  DEFAULT_OFFER_STRIP,
  DEMO_ACCOUNTS,
  LEAD_STATUSES,
  MAX_IMAGES_PER_TEMPLATE,
  STORAGE_KEYS,
  STORAGE_PREFIX,
} from '../utils/constants';
import {
  generateId,
  generateLicenseKey,
  slugify,
} from '../utils/format';
import {
  isCouponExhausted,
  isCouponExpired,
  isSafeHttpUrl,
  isValidEmail,
  validateImageFile,
  validateZipFile,
} from '../utils/validation';
import { ApiError } from './errors';
import {
  clearAllFiles,
  deleteFileRecord,
  extractIdbId,
  getFileRecord,
  isIdbUrl,
  putFileRecord,
  revokeMediaCache,
} from './idb';

let inMemoryToken = null;
let storageHealthWarning = null;

function safeReadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    storageHealthWarning = `Corrupted local data detected for "${key}". Safe defaults were loaded; consider resetting store data if issues persist.`;
    return fallback;
  }
}

function safeWriteJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    if (err?.name === 'QuotaExceededError') {
      throw new ApiError(
        'Browser localStorage is full. Remove old records or reset store data to free space.',
        { code: 'STORAGE_FULL', status: 507 }
      );
    }
    throw new ApiError('Unable to write to browser localStorage. Storage may be blocked.', {
      code: 'STORAGE_UNAVAILABLE',
      status: 500,
    });
  }
}

function ensureSeeded() {
  try {
    if (typeof localStorage === 'undefined') {
      storageHealthWarning = 'localStorage is unavailable. Changes will not persist across reloads.';
      return;
    }
    // Empty arrays for all user-managed collections
    if (localStorage.getItem(STORAGE_KEYS.TEMPLATES) === null) {
      safeWriteJson(STORAGE_KEYS.TEMPLATES, []);
    }
    if (localStorage.getItem(STORAGE_KEYS.BUNDLES) === null) {
      safeWriteJson(STORAGE_KEYS.BUNDLES, []);
    }
    if (localStorage.getItem(STORAGE_KEYS.ORDERS) === null) {
      safeWriteJson(STORAGE_KEYS.ORDERS, []);
    }
    if (localStorage.getItem(STORAGE_KEYS.LICENSES) === null) {
      safeWriteJson(STORAGE_KEYS.LICENSES, []);
    }
    if (localStorage.getItem(STORAGE_KEYS.LEADS) === null) {
      safeWriteJson(STORAGE_KEYS.LEADS, []);
    }
    // Only seeded records: default offer strip and LAUNCH25 coupon
    if (localStorage.getItem(STORAGE_KEYS.OFFER_STRIP) === null) {
      safeWriteJson(STORAGE_KEYS.OFFER_STRIP, DEFAULT_OFFER_STRIP);
    }
    if (localStorage.getItem(STORAGE_KEYS.COUPONS) === null) {
      safeWriteJson(STORAGE_KEYS.COUPONS, [DEFAULT_LAUNCH_COUPON]);
    }
    if (localStorage.getItem(STORAGE_KEYS.USERS) === null) {
      safeWriteJson(STORAGE_KEYS.USERS, [DEMO_ACCOUNTS.admin, DEMO_ACCOUNTS.buyer]);
    }
  } catch (err) {
    storageHealthWarning = err?.message || 'Local storage could not be initialized.';
  }
}

ensureSeeded();

function readTemplates() {
  ensureSeeded();
  const list = safeReadJson(STORAGE_KEYS.TEMPLATES, []);
  return Array.isArray(list) ? list : [];
}

function readBundles() {
  ensureSeeded();
  const list = safeReadJson(STORAGE_KEYS.BUNDLES, []);
  return Array.isArray(list) ? list : [];
}

function readOrders() {
  ensureSeeded();
  const list = safeReadJson(STORAGE_KEYS.ORDERS, []);
  return Array.isArray(list) ? list : [];
}

function readLicenses() {
  ensureSeeded();
  const list = safeReadJson(STORAGE_KEYS.LICENSES, []);
  return Array.isArray(list) ? list : [];
}

function readLeads() {
  ensureSeeded();
  const list = safeReadJson(STORAGE_KEYS.LEADS, []);
  return Array.isArray(list) ? list : [];
}

function readCoupons() {
  ensureSeeded();
  const list = safeReadJson(STORAGE_KEYS.COUPONS, [DEFAULT_LAUNCH_COUPON]);
  return Array.isArray(list) ? list : [DEFAULT_LAUNCH_COUPON];
}

function readOfferStrip() {
  ensureSeeded();
  const strip = safeReadJson(STORAGE_KEYS.OFFER_STRIP, DEFAULT_OFFER_STRIP);
  return strip && typeof strip === 'object' ? strip : DEFAULT_OFFER_STRIP;
}

function readUsers() {
  ensureSeeded();
  const list = safeReadJson(STORAGE_KEYS.USERS, [DEMO_ACCOUNTS.admin, DEMO_ACCOUNTS.buyer]);
  return Array.isArray(list) ? list : [DEMO_ACCOUNTS.admin, DEMO_ACCOUNTS.buyer];
}

function getCurrentUser() {
  const session = safeReadJson(STORAGE_KEYS.SESSION, null);
  return session?.user || null;
}

function requireUser() {
  const user = getCurrentUser();
  if (!user) {
    throw new ApiError('Please sign in to continue.', {
      code: 'UNAUTHORIZED',
      status: 401,
    });
  }
  return user;
}

function requireAdmin() {
  const user = requireUser();
  if (user.role !== 'ADMIN') {
    throw new ApiError('Admin access is required for this action.', {
      code: 'FORBIDDEN',
      status: 403,
    });
  }
  return user;
}

function evaluateCoupon(code, subtotal) {
  const normalized = String(code ?? '').trim().toUpperCase();
  if (!normalized) {
    return { valid: false, error: 'Enter a coupon code.' };
  }
  const coupons = readCoupons();
  const coupon = coupons.find((c) => c.code.toUpperCase() === normalized);
  if (!coupon) {
    return { valid: false, error: `Coupon "${normalized}" was not found.` };
  }
  if (!coupon.isActive) {
    return { valid: false, error: `Coupon "${normalized}" is currently inactive.` };
  }
  if (isCouponExpired(coupon)) {
    return { valid: false, error: `Coupon "${normalized}" has expired.` };
  }
  if (isCouponExhausted(coupon)) {
    return { valid: false, error: `Coupon "${normalized}" has reached its usage limit.` };
  }
  const pct = Math.min(100, Math.max(0, Number(coupon.discountPercent) || 0));
  const base = Math.max(0, Number(subtotal) || 0);
  const discountAmount = Math.round(base * (pct / 100) * 100) / 100;
  const total = Math.max(0, Math.round((base - discountAmount) * 100) / 100);
  return {
    valid: true,
    coupon: { ...coupon },
    discountPercent: pct,
    discountAmount,
    total,
  };
}

function ensureUniqueSlug(desiredSlug, excludeId = null) {
  const templates = readTemplates();
  const base = slugify(desiredSlug) || `template-${Date.now().toString(36)}`;
  let candidate = base;
  let suffix = 2;
  while (templates.some((t) => t.slug === candidate && t.id !== excludeId)) {
    candidate = `${base}-${suffix++}`;
  }
  return candidate;
}

function validateTemplatePayload(payload, { isCreate = false } = {}) {
  const fieldErrors = {};
  const title = String(payload.title ?? '').trim();
  if (!title) fieldErrors.title = 'Template title is required.';

  const tagline = String(payload.tagline ?? '').trim();
  if (!tagline) fieldErrors.tagline = 'A short tagline is required.';

  const priceStandard = Number(payload.priceStandard ?? 0);
  const priceExtended = Number(payload.priceExtended ?? 0);
  if (Number.isNaN(priceStandard) || priceStandard < 0) {
    fieldErrors.priceStandard = 'Standard price must be $0 or greater.';
  }
  if (Number.isNaN(priceExtended) || priceExtended < 0) {
    fieldErrors.priceExtended = 'Agency Extended price must be $0 or greater.';
  }

  const demoUrl = String(payload.demoUrl ?? '').trim();
  if (demoUrl && !isSafeHttpUrl(demoUrl)) {
    fieldErrors.demoUrl = 'Live preview URL must start with https:// or http://.';
  }

  const images = Array.isArray(payload.images) ? payload.images : [];
  if (images.length > MAX_IMAGES_PER_TEMPLATE) {
    fieldErrors.images = `Maximum ${MAX_IMAGES_PER_TEMPLATE} screenshots allowed per template.`;
  }

  if (payload.isPublished) {
    if (images.length === 0 || !payload.coverImageId) {
      fieldErrors.images = 'Upload at least 1 screenshot and choose a cover image before publishing.';
    }
    if (!payload.zipFile?.url) {
      fieldErrors.zipFile = 'Upload the source .zip archive before publishing.';
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    throw new ApiError(
      isCreate
        ? 'Please fix the highlighted template fields before saving.'
        : 'Template validation failed.',
      { code: 'VALIDATION_ERROR', status: 400, fieldErrors }
    );
  }
}

export const demoAdapter = {
  mode: 'demo',

  getStorageWarning() {
    return storageHealthWarning;
  },

  clearStorageWarning() {
    storageHealthWarning = null;
  },

  async resetStoreData() {
    requireAdmin();
    revokeMediaCache();
    try {
      const keysToRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(STORAGE_PREFIX)) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((key) => {
        if (key !== STORAGE_KEYS.SESSION) {
          localStorage.removeItem(key);
        }
      });
    } catch {
      throw new ApiError('Unable to clear localStorage records.', {
        code: 'STORAGE_ERROR',
        status: 500,
      });
    }
    try {
      await clearAllFiles();
    } catch {
      // ignore if IDB unavailable
    }
    storageHealthWarning = null;
    ensureSeeded();
    return { ok: true };
  },

  // --- Auth ---
  auth: {
    async login({ email, password, demoRole }) {
      let user = null;
      if (demoRole === 'ADMIN') {
        user = DEMO_ACCOUNTS.admin;
      } else if (demoRole === 'BUYER') {
        user = DEMO_ACCOUNTS.buyer;
      } else {
        const cleanEmail = String(email ?? '').trim().toLowerCase();
        if (!isValidEmail(cleanEmail)) {
          throw new ApiError('Please enter a valid email address.', {
            code: 'VALIDATION_ERROR',
            status: 400,
          });
        }
        if (!String(password ?? '').trim()) {
          throw new ApiError('Please enter a password (any value works in demo mode).', {
            code: 'VALIDATION_ERROR',
            status: 400,
          });
        }
        const users = readUsers();
        user = users.find((u) => u.email.toLowerCase() === cleanEmail);
        if (!user) {
          user = {
            id: generateId('usr'),
            email: cleanEmail,
            name: cleanEmail.split('@')[0],
            role: 'BUYER',
          };
          safeWriteJson(STORAGE_KEYS.USERS, [...users, user]);
        }
      }
      inMemoryToken = `demo-token-${generateId('t')}`;
      safeWriteJson(STORAGE_KEYS.SESSION, { user, signedInAt: new Date().toISOString() });
      return { user, accessToken: inMemoryToken };
    },

    async refresh() {
      const user = getCurrentUser();
      if (!user) {
        inMemoryToken = null;
        throw new ApiError('Session expired.', { code: 'UNAUTHORIZED', status: 401 });
      }
      inMemoryToken = `demo-token-${generateId('t')}`;
      return { user, accessToken: inMemoryToken };
    },

    async logout() {
      inMemoryToken = null;
      try {
        localStorage.removeItem(STORAGE_KEYS.SESSION);
      } catch {
        // ignore
      }
      return { ok: true };
    },

    async me() {
      const user = getCurrentUser();
      if (!user) return { user: null };
      if (!inMemoryToken) {
        inMemoryToken = `demo-token-${generateId('t')}`;
      }
      return { user };
    },
  },

  // --- Offer Strip ---
  offerStrip: {
    async get() {
      return readOfferStrip();
    },

    async update(payload) {
      requireAdmin();
      const linkUrl = String(payload.linkUrl ?? '/templates').trim() || '/templates';
      if (!isSafeHttpUrl(linkUrl, { allowRelative: true })) {
        throw new ApiError('Offer link URL must be a relative path (e.g. /templates) or https:// URL.', {
          code: 'VALIDATION_ERROR',
          status: 400,
        });
      }
      const next = {
        ...readOfferStrip(),
        isActive: Boolean(payload.isActive),
        badge: String(payload.badge ?? '').trim().slice(0, 32),
        text: String(payload.text ?? '').trim().slice(0, 220),
        couponCode: String(payload.couponCode ?? '').trim().toUpperCase().slice(0, 32),
        linkText: String(payload.linkText ?? '').trim().slice(0, 40),
        linkUrl,
        updatedAt: new Date().toISOString(),
      };
      safeWriteJson(STORAGE_KEYS.OFFER_STRIP, next);
      return next;
    },
  },

  // --- Templates ---
  templates: {
    async list({ includeDrafts = false } = {}) {
      const all = readTemplates();
      if (includeDrafts) {
        const user = getCurrentUser();
        if (user?.role === 'ADMIN') {
          return all;
        }
      }
      return all.filter((t) => t.isPublished);
    },

    async getBySlug(slug, { includeDrafts = false } = {}) {
      const all = readTemplates();
      const found = all.find((t) => t.slug === slug);
      if (!found) {
        throw new ApiError('Template not found.', { code: 'NOT_FOUND', status: 404 });
      }
      if (!found.isPublished && !(includeDrafts && getCurrentUser()?.role === 'ADMIN')) {
        throw new ApiError('Template not found.', { code: 'NOT_FOUND', status: 404 });
      }
      return found;
    },

    async create(payload) {
      requireAdmin();
      validateTemplatePayload(payload, { isCreate: true });
      const templates = readTemplates();
      const now = new Date().toISOString();
      const template = {
        id: generateId('tpl'),
        title: String(payload.title).trim(),
        slug: ensureUniqueSlug(payload.slug || payload.title),
        tagline: String(payload.tagline).trim(),
        description: String(payload.description ?? '').trim(),
        category: payload.category || 'AI & SaaS',
        version: String(payload.version ?? '1.0.0').trim() || '1.0.0',
        priceStandard: Math.max(0, Number(payload.priceStandard ?? 0)),
        priceExtended: Math.max(0, Number(payload.priceExtended ?? 0)),
        demoUrl: String(payload.demoUrl ?? '').trim(),
        stack: Array.isArray(payload.stack) ? payload.stack : ['React 18', 'Tailwind CSS'],
        languages: Array.isArray(payload.languages) ? payload.languages : ['English'],
        supportsDarkMode: payload.supportsDarkMode !== false,
        images: Array.isArray(payload.images) ? payload.images.slice(0, MAX_IMAGES_PER_TEMPLATE) : [],
        coverImageId: payload.coverImageId || payload.images?.[0]?.id || null,
        zipFile: payload.zipFile || null,
        isPublished: Boolean(payload.isPublished),
        isFeatured: Boolean(payload.isFeatured),
        createdAt: now,
        updatedAt: now,
      };
      safeWriteJson(STORAGE_KEYS.TEMPLATES, [template, ...templates]);
      return template;
    },

    async update(id, payload) {
      requireAdmin();
      const templates = readTemplates();
      const index = templates.findIndex((t) => t.id === id);
      if (index === -1) {
        throw new ApiError('Template not found.', { code: 'NOT_FOUND', status: 404 });
      }
      const merged = { ...templates[index], ...payload };
      validateTemplatePayload(merged);
      const updated = {
        ...templates[index],
        title: String(merged.title).trim(),
        slug: ensureUniqueSlug(merged.slug || merged.title, id),
        tagline: String(merged.tagline).trim(),
        description: String(merged.description ?? '').trim(),
        category: merged.category || 'AI & SaaS',
        version: String(merged.version ?? '1.0.0').trim() || '1.0.0',
        priceStandard: Math.max(0, Number(merged.priceStandard ?? 0)),
        priceExtended: Math.max(0, Number(merged.priceExtended ?? 0)),
        demoUrl: String(merged.demoUrl ?? '').trim(),
        stack: Array.isArray(merged.stack) ? merged.stack : [],
        languages: Array.isArray(merged.languages) ? merged.languages : ['English'],
        supportsDarkMode: merged.supportsDarkMode !== false,
        images: Array.isArray(merged.images) ? merged.images.slice(0, MAX_IMAGES_PER_TEMPLATE) : [],
        coverImageId: merged.coverImageId || merged.images?.[0]?.id || null,
        zipFile: merged.zipFile || null,
        isPublished: Boolean(merged.isPublished),
        isFeatured: Boolean(merged.isFeatured),
        updatedAt: new Date().toISOString(),
      };
      const next = [...templates];
      next[index] = updated;
      safeWriteJson(STORAGE_KEYS.TEMPLATES, next);
      return updated;
    },

    async remove(id) {
      requireAdmin();
      const templates = readTemplates();
      const target = templates.find((t) => t.id === id);
      if (!target) {
        throw new ApiError('Template not found.', { code: 'NOT_FOUND', status: 404 });
      }
      // Clean up associated IndexedDB files best-effort
      const fileIds = [];
      (target.images || []).forEach((img) => {
        if (isIdbUrl(img.url)) fileIds.push(extractIdbId(img.url));
      });
      if (isIdbUrl(target.zipFile?.url)) {
        fileIds.push(extractIdbId(target.zipFile.url));
      }
      for (const fid of fileIds) {
        try {
          await deleteFileRecord(fid);
        } catch {
          // ignore cleanup failure
        }
      }
      safeWriteJson(
        STORAGE_KEYS.TEMPLATES,
        templates.filter((t) => t.id !== id)
      );
      return { ok: true };
    },
  },

  // --- Bundles ---
  bundles: {
    async list({ includeInactive = false } = {}) {
      const all = readBundles();
      if (includeInactive && getCurrentUser()?.role === 'ADMIN') return all;
      return all.filter((b) => b.isActive);
    },

    async create(payload) {
      requireAdmin();
      const name = String(payload.name ?? '').trim();
      if (!name) {
        throw new ApiError('Bundle name is required.', { code: 'VALIDATION_ERROR', status: 400 });
      }
      const templateIds = Array.isArray(payload.templateIds) ? payload.templateIds : [];
      if (templateIds.length === 0) {
        throw new ApiError('Select at least one template for this bundle.', {
          code: 'VALIDATION_ERROR',
          status: 400,
        });
      }
      const price = Number(payload.price ?? 0);
      if (Number.isNaN(price) || price < 0) {
        throw new ApiError('Bundle price must be $0 or greater.', {
          code: 'VALIDATION_ERROR',
          status: 400,
        });
      }
      const bundles = readBundles();
      const now = new Date().toISOString();
      const bundle = {
        id: generateId('bnd'),
        name,
        slug: slugify(payload.slug || name) || generateId('bundle'),
        description: String(payload.description ?? '').trim(),
        templateIds,
        price,
        isActive: Boolean(payload.isActive),
        createdAt: now,
        updatedAt: now,
      };
      safeWriteJson(STORAGE_KEYS.BUNDLES, [bundle, ...bundles]);
      return bundle;
    },

    async update(id, payload) {
      requireAdmin();
      const bundles = readBundles();
      const idx = bundles.findIndex((b) => b.id === id);
      if (idx === -1) {
        throw new ApiError('Bundle not found.', { code: 'NOT_FOUND', status: 404 });
      }
      const updated = {
        ...bundles[idx],
        name: String(payload.name ?? bundles[idx].name).trim(),
        slug: slugify(payload.slug || payload.name || bundles[idx].slug),
        description: String(payload.description ?? bundles[idx].description).trim(),
        templateIds: Array.isArray(payload.templateIds)
          ? payload.templateIds
          : bundles[idx].templateIds,
        price: Math.max(0, Number(payload.price ?? bundles[idx].price)),
        isActive:
          payload.isActive !== undefined ? Boolean(payload.isActive) : bundles[idx].isActive,
        updatedAt: new Date().toISOString(),
      };
      const next = [...bundles];
      next[idx] = updated;
      safeWriteJson(STORAGE_KEYS.BUNDLES, next);
      return updated;
    },

    async remove(id) {
      requireAdmin();
      const bundles = readBundles();
      safeWriteJson(
        STORAGE_KEYS.BUNDLES,
        bundles.filter((b) => b.id !== id)
      );
      return { ok: true };
    },
  },

  // --- Coupons ---
  coupons: {
    async list() {
      requireAdmin();
      return readCoupons();
    },

    async validate({ code, subtotal }) {
      return evaluateCoupon(code, subtotal);
    },

    async create(payload) {
      requireAdmin();
      const code = String(payload.code ?? '').trim().toUpperCase().replace(/\s+/g, '');
      if (!code || !/^[A-Z0-9_-]{3,24}$/.test(code)) {
        throw new ApiError('Coupon code must be 3–24 letters, numbers, dashes, or underscores.', {
          code: 'VALIDATION_ERROR',
          status: 400,
        });
      }
      const coupons = readCoupons();
      if (coupons.some((c) => c.code.toUpperCase() === code)) {
        throw new ApiError(`Coupon code "${code}" already exists.`, {
          code: 'CONFLICT',
          status: 409,
        });
      }
      const discountPercent = Number(payload.discountPercent ?? 0);
      if (Number.isNaN(discountPercent) || discountPercent < 1 || discountPercent > 100) {
        throw new ApiError('Discount percent must be between 1 and 100.', {
          code: 'VALIDATION_ERROR',
          status: 400,
        });
      }
      const maxUses =
        payload.maxUses === '' || payload.maxUses === null || payload.maxUses === undefined
          ? null
          : Math.max(1, Math.floor(Number(payload.maxUses)));
      const coupon = {
        id: generateId('cpn'),
        code,
        discountPercent,
        expiresAt: payload.expiresAt ? String(payload.expiresAt) : null,
        maxUses,
        usedCount: 0,
        isActive: payload.isActive !== false,
        createdAt: new Date().toISOString(),
      };
      safeWriteJson(STORAGE_KEYS.COUPONS, [coupon, ...coupons]);
      return coupon;
    },

    async update(id, payload) {
      requireAdmin();
      const coupons = readCoupons();
      const idx = coupons.findIndex((c) => c.id === id);
      if (idx === -1) {
        throw new ApiError('Coupon not found.', { code: 'NOT_FOUND', status: 404 });
      }
      const current = coupons[idx];
      const nextCode = payload.code
        ? String(payload.code).trim().toUpperCase().replace(/\s+/g, '')
        : current.code;
      if (
        nextCode !== current.code &&
        coupons.some((c) => c.code.toUpperCase() === nextCode && c.id !== id)
      ) {
        throw new ApiError(`Coupon code "${nextCode}" already exists.`, {
          code: 'CONFLICT',
          status: 409,
        });
      }
      const discountPercent =
        payload.discountPercent !== undefined
          ? Number(payload.discountPercent)
          : current.discountPercent;
      if (Number.isNaN(discountPercent) || discountPercent < 1 || discountPercent > 100) {
        throw new ApiError('Discount percent must be between 1 and 100.', {
          code: 'VALIDATION_ERROR',
          status: 400,
        });
      }
      const maxUses =
        payload.maxUses === undefined
          ? current.maxUses
          : payload.maxUses === '' || payload.maxUses === null
            ? null
            : Math.max(1, Math.floor(Number(payload.maxUses)));
      const updated = {
        ...current,
        code: nextCode,
        discountPercent,
        expiresAt: payload.expiresAt === undefined ? current.expiresAt : payload.expiresAt || null,
        maxUses,
        isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : current.isActive,
      };
      const next = [...coupons];
      next[idx] = updated;
      safeWriteJson(STORAGE_KEYS.COUPONS, next);
      return updated;
    },

    async remove(id) {
      requireAdmin();
      const coupons = readCoupons();
      safeWriteJson(
        STORAGE_KEYS.COUPONS,
        coupons.filter((c) => c.id !== id)
      );
      return { ok: true };
    },
  },

  // --- Orders & Licenses ---
  orders: {
    async list() {
      requireAdmin();
      return readOrders();
    },

    async grantManual({ email, templateId, licenseType = 'standard', notes = '' }) {
      requireAdmin();
      const cleanEmail = String(email ?? '').trim().toLowerCase();
      if (!isValidEmail(cleanEmail)) {
        throw new ApiError('Enter a valid buyer email address.', {
          code: 'VALIDATION_ERROR',
          status: 400,
        });
      }
      const templates = readTemplates();
      const template = templates.find((t) => t.id === templateId);
      if (!template) {
        throw new ApiError('Selected template was not found.', {
          code: 'NOT_FOUND',
          status: 404,
        });
      }
      const now = new Date().toISOString();
      const orderId = generateId('ord');
      const order = {
        id: orderId,
        buyerEmail: cleanEmail,
        buyerId: null,
        itemType: 'template',
        productId: template.id,
        productName: template.title,
        productSlug: template.slug,
        licenseType,
        subtotal: 0,
        discountAmount: 0,
        totalPaid: 0,
        couponCode: null,
        paymentMethod: 'manual_grant',
        status: 'granted',
        notes: String(notes ?? '').trim(),
        createdAt: now,
      };
      const license = {
        id: generateId('lic'),
        key: generateLicenseKey(),
        orderId,
        buyerEmail: cleanEmail,
        templateId: template.id,
        productName: template.title,
        productSlug: template.slug,
        version: template.version,
        licenseType,
        status: 'active',
        createdAt: now,
      };
      safeWriteJson(STORAGE_KEYS.ORDERS, [order, ...readOrders()]);
      safeWriteJson(STORAGE_KEYS.LICENSES, [license, ...readLicenses()]);
      return { order, license };
    },
  },

  licenses: {
    async listMine() {
      const user = requireUser();
      const all = readLicenses();
      return all.filter((l) => l.buyerEmail.toLowerCase() === user.email.toLowerCase());
    },

    async listAll() {
      requireAdmin();
      return readLicenses();
    },
  },

  // --- Checkout ---
  checkout: {
    async completeDemo({ itemType = 'template', itemId, licenseType = 'standard', couponCode = '' }) {
      const user = requireUser();
      const now = new Date().toISOString();
      const templates = readTemplates();
      const bundles = readBundles();

      let productName = '';
      let productSlug = '';
      let subtotal = 0;
      let grantedTemplates = [];

      if (itemType === 'bundle') {
        const bundle = bundles.find((b) => b.id === itemId && b.isActive);
        if (!bundle) {
          throw new ApiError('Bundle not found or inactive.', { code: 'NOT_FOUND', status: 404 });
        }
        productName = bundle.name;
        productSlug = bundle.slug;
        subtotal = Number(bundle.price ?? 0);
        grantedTemplates = templates.filter((t) => bundle.templateIds.includes(t.id));
        if (grantedTemplates.length === 0) {
          throw new ApiError('This bundle does not contain any templates yet.', {
            code: 'VALIDATION_ERROR',
            status: 400,
          });
        }
      } else {
        const template = templates.find((t) => t.id === itemId && t.isPublished);
        if (!template) {
          throw new ApiError('Template not found or not published.', {
            code: 'NOT_FOUND',
            status: 404,
          });
        }
        productName = template.title;
        productSlug = template.slug;
        subtotal = Number(
          licenseType === 'extended' ? template.priceExtended : template.priceStandard
        );
        grantedTemplates = [template];
      }

      let discountAmount = 0;
      let appliedCoupon = null;
      let totalPaid = subtotal;

      if (subtotal > 0 && String(couponCode).trim()) {
        const evalResult = evaluateCoupon(couponCode, subtotal);
        if (!evalResult.valid) {
          throw new ApiError(evalResult.error, {
            code: 'INVALID_COUPON',
            status: 400,
          });
        }
        appliedCoupon = evalResult.coupon;
        discountAmount = evalResult.discountAmount;
        totalPaid = evalResult.total;
      }

      const orderId = generateId('ord');
      const order = {
        id: orderId,
        buyerEmail: user.email,
        buyerId: user.id,
        itemType,
        productId: itemId,
        productName,
        productSlug,
        licenseType: itemType === 'bundle' ? 'standard' : licenseType,
        subtotal,
        discountAmount,
        totalPaid,
        couponCode: appliedCoupon ? appliedCoupon.code : null,
        paymentMethod: totalPaid === 0 ? 'free' : 'demo_simulation',
        status: 'paid',
        createdAt: now,
      };

      const newLicenses = grantedTemplates.map((tpl) => ({
        id: generateId('lic'),
        key: generateLicenseKey(),
        orderId,
        buyerEmail: user.email,
        templateId: tpl.id,
        productName: tpl.title,
        productSlug: tpl.slug,
        version: tpl.version,
        licenseType: itemType === 'bundle' ? 'standard' : licenseType,
        status: 'active',
        createdAt: now,
      }));

      // Increment coupon usage
      if (appliedCoupon) {
        const coupons = readCoupons().map((c) =>
          c.id === appliedCoupon.id ? { ...c, usedCount: Number(c.usedCount ?? 0) + 1 } : c
        );
        safeWriteJson(STORAGE_KEYS.COUPONS, coupons);
      }

      safeWriteJson(STORAGE_KEYS.ORDERS, [order, ...readOrders()]);
      safeWriteJson(STORAGE_KEYS.LICENSES, [...newLicenses, ...readLicenses()]);

      return { order, licenses: newLicenses };
    },
  },

  // --- Leads ---
  leads: {
    async list() {
      requireAdmin();
      return readLeads();
    },

    async create(payload) {
      const name = String(payload.name ?? '').trim();
      const email = String(payload.email ?? '').trim().toLowerCase();
      const message = String(payload.message ?? '').trim();
      if (!name) {
        throw new ApiError('Please enter your name.', { code: 'VALIDATION_ERROR', status: 400 });
      }
      if (!isValidEmail(email)) {
        throw new ApiError('Please enter a valid email address.', {
          code: 'VALIDATION_ERROR',
          status: 400,
        });
      }
      if (!message) {
        throw new ApiError('Please describe your project requirements.', {
          code: 'VALIDATION_ERROR',
          status: 400,
        });
      }
      const lead = {
        id: generateId('lead'),
        name,
        email,
        company: String(payload.company ?? '').trim(),
        serviceTier: String(payload.serviceTier ?? 'Custom Backend Inquiry').trim(),
        templateSlug: payload.templateSlug ? String(payload.templateSlug) : null,
        templateTitle: payload.templateTitle ? String(payload.templateTitle) : null,
        budget: String(payload.budget ?? '').trim(),
        message,
        status: 'New',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      safeWriteJson(STORAGE_KEYS.LEADS, [lead, ...readLeads()]);
      return lead;
    },

    async updateStatus(id, status) {
      requireAdmin();
      if (!LEAD_STATUSES.includes(status)) {
        throw new ApiError('Invalid lead status.', { code: 'VALIDATION_ERROR', status: 400 });
      }
      const leads = readLeads();
      const idx = leads.findIndex((l) => l.id === id);
      if (idx === -1) {
        throw new ApiError('Lead not found.', { code: 'NOT_FOUND', status: 404 });
      }
      const updated = { ...leads[idx], status, updatedAt: new Date().toISOString() };
      const next = [...leads];
      next[idx] = updated;
      safeWriteJson(STORAGE_KEYS.LEADS, next);
      return updated;
    },

    async remove(id) {
      requireAdmin();
      const leads = readLeads();
      safeWriteJson(
        STORAGE_KEYS.LEADS,
        leads.filter((l) => l.id !== id)
      );
      return { ok: true };
    },
  },

  // --- Uploads (IndexedDB) ---
  uploads: {
    async uploadImage(file) {
      requireAdmin();
      const err = validateImageFile(file);
      if (err) {
        throw new ApiError(err, { code: 'INVALID_FILE', status: 400 });
      }
      const id = generateId('img');
      const record = {
        id,
        kind: 'image',
        name: file.name,
        mimeType: file.type || 'image/png',
        size: file.size,
        blob: file,
        createdAt: new Date().toISOString(),
      };
      await putFileRecord(record);
      return {
        id,
        name: file.name,
        mimeType: record.mimeType,
        size: file.size,
        url: `idb://${id}`,
      };
    },

    async uploadZip(file) {
      requireAdmin();
      const err = validateZipFile(file);
      if (err) {
        throw new ApiError(err, { code: 'INVALID_FILE', status: 400 });
      }
      const id = generateId('zip');
      const record = {
        id,
        kind: 'zip',
        name: file.name,
        mimeType: file.type || 'application/zip',
        size: file.size,
        blob: file,
        createdAt: new Date().toISOString(),
      };
      await putFileRecord(record);
      return {
        id,
        name: file.name,
        mimeType: record.mimeType,
        size: file.size,
        url: `idb://${id}`,
        uploadedAt: record.createdAt,
      };
    },
  },

  // --- Downloads ---
  downloads: {
    async getTemplateDownload(licenseId) {
      const user = requireUser();
      const licenses = readLicenses();
      const license = licenses.find((l) => l.id === licenseId);
      if (!license) {
        throw new ApiError('License not found.', { code: 'NOT_FOUND', status: 404 });
      }
      if (
        user.role !== 'ADMIN' &&
        license.buyerEmail.toLowerCase() !== user.email.toLowerCase()
      ) {
        throw new ApiError('You do not have access to this license.', {
          code: 'FORBIDDEN',
          status: 403,
        });
      }
      const template = readTemplates().find((t) => t.id === license.templateId);
      if (!template?.zipFile?.url) {
        throw new ApiError(
          'Source archive is no longer attached to this template. Contact support.',
          { code: 'FILE_MISSING', status: 404 }
        );
      }
      if (isIdbUrl(template.zipFile.url)) {
        const record = await getFileRecord(extractIdbId(template.zipFile.url));
        if (!record?.blob) {
          throw new ApiError(
            'The .zip archive is missing from local IndexedDB storage.',
            { code: 'FILE_MISSING', status: 404 }
          );
        }
        const blobUrl = URL.createObjectURL(record.blob);
        return {
          url: blobUrl,
          filename: template.zipFile.name || `${template.slug}.zip`,
          revokeAfter: true,
        };
      }
      return {
        url: template.zipFile.url,
        filename: template.zipFile.name || `${template.slug}.zip`,
        revokeAfter: false,
      };
    },
  },
};
