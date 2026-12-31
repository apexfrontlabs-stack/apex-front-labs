import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError, badRequest, notFound } from '../utils/errors.js';
import { evaluateCoupon } from './couponService.js';
import { createLicenseWithUniqueKey } from './licenseService.js';
import { sendPurchaseEmail } from './emailService.js';

export async function resolvePurchasableItem({ itemType, itemId, licenseType }, db = prisma) {
  if (itemType === 'template') {
    const template = await db.template.findFirst({
      where: {
        id: itemId,
        deletedAt: null,
        isPublished: true,
      },
    });
    if (!template) {
      throw notFound('Template is not available for purchase.', 'ITEM_NOT_FOUND');
    }

    const subtotalCents =
      licenseType === 'extended' ? template.priceExtended : template.priceStandard;

    return {
      productName: template.title,
      subtotalCents,
      templates: [template],
    };
  }

  if (itemType === 'bundle') {
    const bundle = await db.bundle.findFirst({
      where: {
        id: itemId,
        isActive: true,
      },
      include: {
        templates: {
          where: { deletedAt: null },
        },
      },
    });

    if (!bundle) {
      throw notFound('Bundle is not available for purchase.', 'ITEM_NOT_FOUND');
    }

    if (bundle.templates.length === 0) {
      throw badRequest('This bundle has no available templates.', undefined, 'EMPTY_BUNDLE');
    }

    return {
      productName: bundle.name,
      subtotalCents: bundle.price,
      templates: bundle.templates,
    };
  }

  throw badRequest('Invalid item type.', { itemType: 'Must be "template" or "bundle".' });
}

async function createPolarCheckout({ session, user }) {
  if (!env.POLAR_ACCESS_TOKEN || !env.POLAR_PRODUCT_ID) {
    throw new AppError(
      503,
      'PAYMENT_PROVIDER_UNCONFIGURED',
      'Hosted checkout is not configured on this server.'
    );
  }

  const polarApiBase =
    env.POLAR_ENV === 'sandbox'
      ? 'https://polar.sh'
      : 'https://polar.sh';

  const response = await fetch(polarApiBase, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.POLAR_ACCESS_TOKEN}`,
    },
    body: JSON.stringify({
      products: [String(env.POLAR_PRODUCT_ID)],
      amount: session.totalCents,
      currency: String(env.POLAR_CURRENCY || 'usd').toLowerCase(),
      customer_email: user.email,
      customer_name: user.name,
      success_url: `${env.FRONTEND_URL}/account/downloads?checkout_id={CHECKOUT_ID}`,
      metadata: {
        session_id: session.id,
        product_name: session.productName,
        license_type: session.licenseType,
      },
    }),
  });

  if (!response.ok) {
    const errorPayload = await response.json().catch(() => null);
    const providerDetail =
      typeof errorPayload?.detail === 'string'
        ? errorPayload.detail
        : errorPayload?.detail?.[0]?.msg;
    console.error('[Polar:CheckoutError]', response.status, providerDetail || '');
    throw new AppError(
      502,
      'PAYMENT_PROVIDER_ERROR',
      providerDetail || 'Unable to create hosted checkout session. Please try again.'
    );
  }

  const body = await response.json();
  const checkoutUrl = body?.url;
  const providerCheckoutId = body?.id ? String(body.id) : null;

  if (!checkoutUrl || typeof checkoutUrl !== 'string') {
    throw new AppError(
      502,
      'PAYMENT_PROVIDER_ERROR',
      'Payment provider returned an invalid checkout response.'
    );
  }

  return { checkoutUrl, providerCheckoutId };
}

export async function createCheckoutSession({
  user,
  itemType,
  itemId,
  licenseType,
  couponCode,
}) {
  const item = await resolvePurchasableItem({ itemType, itemId, licenseType });

  let coupon = null;
  let discountCents = 0;
  let totalCents = item.subtotalCents;

  if (couponCode && couponCode.trim()) {
    const evaluation = await evaluateCoupon({
      code: couponCode,
      subtotalCents: item.subtotalCents,
    });
    if (!evaluation.valid) {
      throw badRequest(evaluation.reason, { couponCode: evaluation.reason }, 'INVALID_COUPON');
    }
    coupon = evaluation.coupon;
    discountCents = evaluation.discountCents;
    totalCents = evaluation.totalCents;
  }

  const currencyCode = String(env.POLAR_CURRENCY || 'USD').toUpperCase();

  // Free / 100%-discounted checkout path
  if (totalCents === 0) {
    const result = await prisma.$transaction(async (tx) => {
      if (coupon) {
        const updated = await tx.coupon.updateMany({
          where: {
            id: coupon.id,
            isActive: true,
            usedCount: { lt: coupon.maxUses },
          },
          data: { usedCount: { increment: 1 } },
        });
        if (updated.count !== 1) {
          throw badRequest(
            'This coupon has reached its usage limit.',
            { couponCode: 'Coupon usage limit reached.' },
            'INVALID_COUPON'
          );
        }
      }

      const session = await tx.checkoutSession.create({
        data: {
          userId: user.id,
          itemType,
          itemId,
          productName: item.productName,
          licenseType,
          currency: currencyCode,
          subtotalCents: item.subtotalCents,
          discountCents,
          totalCents: 0,
          couponId: coupon ? coupon.id : null,
          couponCode: coupon ? coupon.code : null,
          status: 'unlocked',
        },
      });

      const order = await tx.order.create({
        data: {
          userId: user.id,
          checkoutSessionId: session.id,
          buyerEmail: user.email,
          gatewayOrderId: `free_${crypto.randomUUID()}`,
          itemType,
          itemId,
          productName: item.productName,
          licenseType,
          subtotal: item.subtotalCents,
          discountAmount: discountCents,
          totalPaid: 0,
          couponCode: coupon ? coupon.code : null,
          status: 'paid',
        },
      });

      const licenses = [];
      for (const tpl of item.templates) {
        const license = await createLicenseWithUniqueKey(
          {
            userId: user.id,
            buyerEmail: user.email,
            templateId: tpl.id,
            templateTitle: tpl.title,
            orderId: order.id,
            licenseType,
            status: 'active',
          },
          tx
        );
        licenses.push(license);
      }

      return { order, licenses };
    });

    await sendPurchaseEmail({
      to: user.email,
      productName: item.productName,
      licenses: result.licenses,
    });

    return {
      status: 'unlocked',
      order: result.order,
      licenses: result.licenses,
    };
  }

  const minChargeCents = Number(env.POLAR_MIN_CHARGE_CENTS ?? 50);
  if (minChargeCents > 0 && totalCents < minChargeCents) {
    const minDollars = (minChargeCents / 100).toFixed(2);
    throw badRequest(
      `Total after discount must be at least $${minDollars} ${currencyCode} for card checkout.`,
      { couponCode: `Discounted total is below the $${minDollars} minimum charge.` },
      'BELOW_MINIMUM_CHARGE'
    );
  }

  const session = await prisma.checkoutSession.create({
    data: {
      userId: user.id,
      itemType,
      itemId,
      productName: item.productName,
      licenseType,
      currency: currencyCode,
      subtotalCents: item.subtotalCents,
      discountCents,
      totalCents,
      couponId: coupon ? coupon.id : null,
      couponCode: coupon ? coupon.code : null,
      status: 'pending_payment',
    },
  });

  try {
    const { checkoutUrl, providerCheckoutId } = await createPolarCheckout({
      session,
      user,
    });

    await prisma.checkoutSession.update({
      where: { id: session.id },
      data: { providerCheckoutId },
    });

    return {
      status: 'pending_payment',
      checkoutUrl,
    };
  } catch (err) {
    await prisma.checkoutSession.update({
      where: { id: session.id },
      data: { status: 'failed' },
    });
    throw err;
  }
}
