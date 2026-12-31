import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError, unauthorized, badRequest } from '../utils/errors.js';
import { createLicenseWithUniqueKey } from './licenseService.js';
import { sendPurchaseEmail } from './emailService.js';

function verifyStandardWebhook({ rawBody, headers, secret }) {
  const webhookId = headers['webhook-id'];
  const webhookTimestamp = headers['webhook-timestamp'];
  const webhookSignature = headers['webhook-signature'];

  if (!webhookId || !webhookTimestamp || !webhookSignature) {
    return false;
  }

  // Reject replay attacks older than 5 minutes
  const nowSec = Math.floor(Date.now() / 1000);
  const tsSec = Number(webhookTimestamp);
  if (!Number.isFinite(tsSec) || Math.abs(nowSec - tsSec) > 300) {
    return false;
  }

  // Polar secrets start with "polar_whs_" or "whsec_"
  const cleanSecret = String(secret).replace(/^(polar_whs_|whsec_)/, '');
  const secretBytes = Buffer.from(cleanSecret, 'base64');

  const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody);
  const signedPayload = `${webhookId}.${webhookTimestamp}.${bodyStr}`;
  const expectedSig = crypto
    .createHmac('sha256', secretBytes)
    .update(signedPayload)
    .digest('base64');

  const signatures = String(webhookSignature).split(' ');
  return signatures.some((entry) => {
    const [version, sig] = entry.split(',');
    if (version !== 'v1' || !sig) return false;
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
}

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

export async function processPaymentWebhook({ rawBody, headers = {} }) {
  if (!env.POLAR_WEBHOOK_SECRET) {
    throw new AppError(503, 'WEBHOOK_NOT_CONFIGURED', 'Webhook secret is not configured.');
  }

  const isValid = verifyStandardWebhook({
    rawBody,
    headers,
    secret: env.POLAR_WEBHOOK_SECRET,
  });

  if (!isValid) {
    throw unauthorized('Invalid webhook signature.', 'INVALID_WEBHOOK_SIGNATURE');
  }

  let payload;
  try {
    payload = JSON.parse(rawBody.toString('utf8'));
  } catch {
    throw badRequest('Webhook payload is not valid JSON.', undefined, 'INVALID_PAYLOAD');
  }

  const eventName = String(payload?.type || '').trim();
  const data = payload?.data || {};
  const orderIdRaw = data?.id;

  if (!eventName || !orderIdRaw) {
    return { ok: true, ignored: true };
  }

  const gatewayOrderId = String(orderIdRaw);

  if (eventName === 'order.refunded') {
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

    return { ok: true, event: 'order.refunded', ...refunded };
  }

  if (eventName !== 'order.paid') {
    return { ok: true, ignored: true, event: eventName };
  }

  if (data.status !== 'paid' || data.refunded === true) {
    return { ok: true, ignored: true, reason: 'order_not_paid' };
  }

  const sessionId = data?.metadata?.session_id;
  if (!sessionId || typeof sessionId !== 'string') {
    throw badRequest('Missing session_id in webhook metadata.', undefined, 'MISSING_SESSION_ID');
  }

  const expectedCurrency = String(env.POLAR_CURRENCY || 'USD').toUpperCase();
  const orderCurrency = String(data.currency || '').toUpperCase();
  if (orderCurrency && orderCurrency !== expectedCurrency) {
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

  // Polar reports subtotal_amount (pre-tax) and total_amount (with tax) in cents
  const reportedSubtotal =
    typeof data.subtotal_amount === 'number' ? Math.round(data.subtotal_amount) : null;
  const reportedTotal =
    typeof data.total_amount === 'number' ? Math.round(data.total_amount) : null;

  const matchesExpectedSubtotal =
    reportedSubtotal === null || reportedSubtotal === session.totalCents;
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

      const buyerEmail =
        session.user?.email ||
        String(data?.customer?.email || '').trim().toLowerCase();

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
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return { ok: true, duplicate: true };
    }
    throw err;
  }

  if (fulfillmentResult.duplicate) {
    return { ok: true, duplicate: true };
  }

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
