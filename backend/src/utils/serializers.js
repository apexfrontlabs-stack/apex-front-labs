import { centsToDollars } from './money.js';

const LEAD_STATUS_TO_API = {
  New: 'New',
  Contacted: 'Contacted',
  InProgress: 'In Progress',
  Won: 'Won',
  Closed: 'Closed',
};

const LEAD_STATUS_FROM_API = {
  New: 'New',
  Contacted: 'Contacted',
  'In Progress': 'InProgress',
  Won: 'Won',
  Closed: 'Closed',
};

export function toPrismaLeadStatus(apiStatus) {
  return LEAD_STATUS_FROM_API[apiStatus] ?? null;
}

export function serializeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
  };
}

export function serializeOfferStrip(strip) {
  if (!strip) return null;
  return {
    id: strip.id,
    isActive: strip.isActive,
    badge: strip.badge,
    text: strip.text,
    couponCode: strip.couponCode ?? null,
    linkText: strip.linkText ?? null,
    linkUrl: strip.linkUrl ?? null,
    updatedAt: strip.updatedAt.toISOString(),
  };
}

export function serializeImageArray(images) {
  if (!Array.isArray(images)) return [];
  return images.map((img) => ({
    id: img.id,
    url: img.url,
    name: img.name,
    mimeType: img.mimeType,
    size: img.size,
  }));
}

export function serializeZipFile(zipFile) {
  if (!zipFile || typeof zipFile !== 'object') return null;
  // Never expose internal storage key in any API response
  return {
    id: zipFile.id,
    url: null,
    name: zipFile.name,
    mimeType: zipFile.mimeType,
    size: zipFile.size,
    uploadedAt: zipFile.uploadedAt ?? null,
  };
}

export function serializeTemplate(template) {
  if (!template) return null;
  return {
    id: template.id,
    title: template.title,
    slug: template.slug,
    tagline: template.tagline,
    description: template.description,
    category: template.category,
    version: template.version,
    priceStandard: centsToDollars(template.priceStandard),
    priceExtended: centsToDollars(template.priceExtended),
    demoUrl: template.demoUrl ?? null,
    stack: Array.isArray(template.stack) ? template.stack : [],
    languages: Array.isArray(template.languages) ? template.languages : [],
    features: Array.isArray(template.features) ? template.features : [],
    images: serializeImageArray(template.images),
    coverImageId: template.coverImageId ?? null,
    zipFile: serializeZipFile(template.zipFile),
    isPublished: template.isPublished,
    isFeatured: template.isFeatured,
    authorId: template.authorId ?? null,
    deletedAt: template.deletedAt ? template.deletedAt.toISOString() : null,
    createdAt: template.createdAt.toISOString(),
    updatedAt: template.updatedAt.toISOString(),
  };
}

export function serializeBundle(bundle) {
  if (!bundle) return null;
  const templates = Array.isArray(bundle.templates) ? bundle.templates : [];
  return {
    id: bundle.id,
    name: bundle.name,
    slug: bundle.slug,
    description: bundle.description,
    price: centsToDollars(bundle.price),
    isActive: bundle.isActive,
    templateIds: templates.map((t) => t.id),
    templates: templates.map((t) => ({
      id: t.id,
      title: t.title,
      slug: t.slug,
      tagline: t.tagline,
      priceStandard: centsToDollars(t.priceStandard),
      priceExtended: centsToDollars(t.priceExtended),
      images: serializeImageArray(t.images),
      coverImageId: t.coverImageId ?? null,
      isPublished: t.isPublished,
    })),
    createdAt: bundle.createdAt.toISOString(),
    updatedAt: bundle.updatedAt.toISOString(),
  };
}

export function serializeCoupon(coupon) {
  if (!coupon) return null;
  return {
    id: coupon.id,
    code: coupon.code,
    discountPercent: coupon.discountPercent,
    maxUses: coupon.maxUses,
    usedCount: coupon.usedCount,
    expiresAt: coupon.expiresAt ? coupon.expiresAt.toISOString() : null,
    isActive: coupon.isActive,
    createdAt: coupon.createdAt.toISOString(),
    updatedAt: coupon.updatedAt.toISOString(),
  };
}

export function serializeOrder(order) {
  if (!order) return null;
  return {
    id: order.id,
    userId: order.userId ?? null,
    buyerEmail: order.buyerEmail,
    gatewayOrderId: order.gatewayOrderId,
    itemType: order.itemType,
    itemId: order.itemId,
    productName: order.productName,
    licenseType: order.licenseType,
    subtotal: centsToDollars(order.subtotal),
    discountAmount: centsToDollars(order.discountAmount),
    totalPaid: centsToDollars(order.totalPaid),
    couponCode: order.couponCode ?? null,
    status: order.status,
    notes: order.notes ?? null,
    createdAt: order.createdAt.toISOString(),
  };
}

export function serializeLicense(license) {
  if (!license) return null;
  return {
    id: license.id,
    userId: license.userId ?? null,
    buyerEmail: license.buyerEmail,
    templateId: license.templateId ?? null,
    templateTitle: license.templateTitle,
    orderId: license.orderId ?? null,
    licenseKey: license.licenseKey,
    licenseType: license.licenseType,
    status: license.status,
    downloadCount: license.downloadCount,
    createdAt: license.createdAt.toISOString(),
  };
}

export function serializeLead(lead) {
  if (!lead) return null;
  return {
    id: lead.id,
    name: lead.name,
    email: lead.email,
    company: lead.company ?? null,
    serviceTier: lead.serviceTier,
    templateSlug: lead.templateSlug ?? null,
    templateTitle: lead.templateTitle ?? null,
    budget: lead.budget,
    message: lead.message,
    status: LEAD_STATUS_TO_API[lead.status] ?? 'New',
    createdAt: lead.createdAt.toISOString(),
  };
}
