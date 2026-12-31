import crypto from 'node:crypto';
import { prisma } from '../config/prisma.js';
import { notFound } from '../utils/errors.js';
import { serializeOrder, serializeLicense } from '../utils/serializers.js';
import { createLicenseWithUniqueKey } from '../services/licenseService.js';
import { sendPurchaseEmail } from '../services/emailService.js';

export async function listOrders(_req, res) {
  const orders = await prisma.order.findMany({
    orderBy: { createdAt: 'desc' },
  });
  res.status(200).json(orders.map(serializeOrder));
}

export async function manualGrantOrder(req, res) {
  const { email, templateId, licenseType, notes } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const template = await prisma.template.findFirst({
    where: { id: templateId, deletedAt: null },
  });
  if (!template) {
    throw notFound('Template not found.');
  }

  // Only link immediately if an account with this email is already verified
  const verifiedUser = await prisma.user.findFirst({
    where: {
      email: normalizedEmail,
      emailVerifiedAt: { not: null },
    },
    select: { id: true },
  });

  const subtotalCents =
    licenseType === 'extended' ? template.priceExtended : template.priceStandard;

  const { order, license } = await prisma.$transaction(async (tx) => {
    const createdOrder = await tx.order.create({
      data: {
        userId: verifiedUser?.id ?? null,
        buyerEmail: normalizedEmail,
        gatewayOrderId: `manual_${crypto.randomUUID()}`,
        itemType: 'template',
        itemId: template.id,
        productName: template.title,
        licenseType,
        subtotal: subtotalCents,
        discountAmount: subtotalCents,
        totalPaid: 0,
        status: 'paid',
        notes: notes || null,
      },
    });

    const createdLicense = await createLicenseWithUniqueKey(
      {
        userId: verifiedUser?.id ?? null,
        buyerEmail: normalizedEmail,
        templateId: template.id,
        templateTitle: template.title,
        orderId: createdOrder.id,
        licenseType,
        status: 'active',
      },
      tx
    );

    return { order: createdOrder, license: createdLicense };
  });

  await sendPurchaseEmail({
    to: normalizedEmail,
    productName: template.title,
    licenses: [license],
  });

  res.status(201).json({
    order: serializeOrder(order),
    license: serializeLicense(license),
  });
}
