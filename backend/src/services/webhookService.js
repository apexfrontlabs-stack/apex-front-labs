import { Prisma } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { verifyHmacSha256Hex } from '../utils/crypto.js';
import { AppError, unauthorized, badRequest } from '../utils/errors.js';
import { createLicenseWithUniqueKey } from './licenseService.js';
import { sendPurchaseEmail } from './emailService.js';

function getOrderTemplates(session, tx) {
  if (session.itemType === 'template') {
    return tx.template
      .findUnique({ where: { id: session.itemId } })
      .then((tpl) => (tpl ? [tpl] : []));
  }
  return tx.bundle
    .findUnique({
      where: { id: session.itemId },
      include: { templates: true },
    })
    .then((bundle) => (bundle ? bundle.templates : []));
}

export async function processPaymentWebhook({ rawBody, signatureHeader, eventHeader }) {
  if (!env.LEMON_WEBHOOK_SECRET) {
    throw new AppError(503, 'WEBHOOK_NOT_CONFIGURED', 'Webhook secret is not configured.');
  }

  if (!verifyHmacSha256Hex(rawBody, env.LEMON_WEBHOOK_SECRET, signatureHeader)) {
    throw unauthorized('Invalid webhook signature.', 'INVALID_WEBHOOK_SIGNATURE');
  }

  let payload;
  try {
    payload = JSON.parse(rawBody.toString('utf8'));
  } catch {
    throw badRequest('Webhook payload is not valid JSON.', undefined, 'INVALID_PAYLOAD');
  }

  const eventName = String(payload?.meta?.event_name || eventHeader || '').trim();
  const orderIdRaw = payload?.data?.id;
  const attrs = payload?.data?.attributes || {};

  if (!eventName || !orderIdRaw) {
    return { ok: true, ignored: true };
  }

  const gatewayOrderId = String(orderIdRaw);

  if (eventName === 'order_refunded') {
    const refunded = await prisma.$transaction(async (tx) => {
      const existingOrder = await tx.order.findUnique({
        where: { gatewayOrderId },
      });
      if (!existingOrder) {
        return { found: false };
      }

      await tx.order.update({
        where: { id: existingOrder.id },
        data: { status: 'refunded' },
      });

      const revoked = await tx.license.updateMany({
        where: { orderId: existingOrder.id, status: 'active' },
        data: { status: 'revoked' },
      });

      return { found: true, revokedCount: revoked.count };
    });

    return { ok: true, event: 'order_refunded', ...refunded };
  }

  if (eventName !== 'order_created') {
    return { ok: true, ignored: true, event: eventName };
  }

  // Only fulfill paid orders
  if (attrs.status !== 'paid' || attrs.refunded === true) {
    return { ok: true, ignored: true, reason: 'order_not_paid' };
  }

  const sessionId = payload?.meta?.custom_data?.session_id;
  if (!sessionId || typeof sessionId !== 'string') {
    throw badRequest('Missing session_id in webhook custom data.', undefined, 'MISSING_SESSION_ID');
  }

  // Verify store, variant, currency, and amount before fulfilling
  if (env.LEMON_STORE_ID && String(attrs.store_id) !== String(env.LEMON_STORE_ID)) {
    throw badRequest('Webhook store mismatch.', undefined, 'STORE_MISMATCH');
  }

  const firstItem = attrs.first_order_item || {};
  if (env.LEMON_VARIANT_ID && String(firstItem.variant_id) !== String(env.LEMON_VARIANT_ID)) {
    throw badRequest('Webhook variant mismatch.', undefined, 'VARIANT_MISMATCH');
  }

  const orderCurrency = String(attrs.currency || '').toUpperCase();
  if (orderCurrency !== env.LEMON_CURRENCY) {
    throw badRequest('Webhook currency mismatch.', undefined, 'CURRENCY_MISMATCH');
  }

  const session = await prisma.checkoutSession.findUnique({
    where: { id: sessionId },
    include: {
      user: { select: { id: true, email: true } },
    },
  });

  if (!session) {
    throw badRequest('Checkout session not found.', undefined, 'SESSION_NOT_FOUND');
  }

  // Validate billed item amount (cents). Lemon Squeezy may add tax on top of custom_price,
  // so verify subtotal / item price equals our snapshot and total is at least our snapshot.
  const reportedItemPrice = Number.isInteger(firstItem.price) ? firstItem.price : null;
  const reportedSubtotal = typeof attrs.subtotal === 'number' ? Math.round(attrs.subtotal) : null;
  const reportedTotal = typeof attrs.total === 'number' ? Math.round(attrs.total) : null;

  const matchesExpectedSubtotal =
    reportedSubtotal === session.totalCents || reportedItemPrice === session.totalCents;
  const meetsMinimumTotal =
    reportedTotal === null ? matchesExpectedSubtotal : reportedTotal >= session.totalCents;

  if (!matchesExpectedSubtotal || !meetsMinimumTotal) {
    throw badRequest('Webhook payment amount mismatch.', undefined, 'AMOUNT_MISMATCH');
  }

  let fulfillmentResult;
  try {
    fulfillmentResult = await prisma.$transaction(async (tx) => {
      const existingOrder = await tx.order.findFirst({
        where: {
          OR: [{ gatewayOrderId }, { checkoutSessionId: session.id }],
        },
      });
      if (existingOrder) {
        return { duplicate: true, order: existingOrder, licenses: [] };
      }

      const templates = await getOrderTemplates(session, tx);

      if (session.couponId) {
        await tx.coupon.update({
          where: { id: session.couponId },
          data: { usedCount: { increment: 1 } },
        });
      }

      const buyerEmail = session.user?.email || String(attrs.user_email || '').trim().toLowerCase();

      const order = await tx.order.create({
        data: {
          userId: session.userId,
          checkoutSessionId: session.id,
          buyerEmail,
          gatewayOrderId,
          itemType: session.itemType,
          itemId: session.itemId,
          productName: session.productName,
          licenseType: session.licenseType,
          subtotal: session.subtotalCents,
          discountAmount: session.discountCents,
          totalPaid: reportedTotal !== null ? reportedTotal : session.totalCents,
          couponCode: session.couponCode,
          status: 'paid',
        },
      });

      const licenses = [];
      for (const tpl of templates) {
        const license = await createLicenseWithUniqueKey(
          {
            userId: session.userId,
            buyerEmail,
            templateId: tpl.id,
            templateTitle: tpl.title,
            orderId: order.id,
            licenseType: session.licenseType,
            status: 'active',
          },
          tx
        );
        licenses.push(license);
      }

      await tx.checkoutSession.update({
        where: { id: session.id },
        data: { status: 'completed' },
      });

      return { duplicate: false, order, licenses, buyerEmail };
    });
  } catch (err) {
    // Handle concurrent webhook delivery hitting unique constraint cleanly as idempotent duplicate
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return { ok: true, duplicate: true };
    }
    throw err;
  }

  if (fulfillmentResult.duplicate) {
    return { ok: true, duplicate: true };
  }

  // Send purchase confirmation email strictly after transaction commit
  await sendPurchaseEmail({
    to: fulfillmentResult.buyerEmail,
    productName: session.productName,
    licenses: fulfillmentResult.licenses,
  });

  return {
    ok: true,
    duplicate: false,
    orderId: fulfillmentResult.order.id,
    licensesIssued: fulfillmentResult.licenses.length,
  };
}
