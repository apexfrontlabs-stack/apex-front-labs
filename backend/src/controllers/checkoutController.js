import { createCheckoutSession } from '../services/checkoutService.js';
import { processPaymentWebhook } from '../services/webhookService.js';
import { serializeOrder, serializeLicense } from '../utils/serializers.js';

export async function createSession(req, res) {
  const { itemType, itemId, licenseType, couponCode } = req.body;

  const result = await createCheckoutSession({
    user: req.user,
    itemType,
    itemId,
    licenseType,
    couponCode,
  });

  if (result.status === 'unlocked') {
    res.status(200).json({
      status: 'unlocked',
      order: serializeOrder(result.order),
      licenses: result.licenses.map(serializeLicense),
    });
    return;
  }

  res.status(200).json({
    status: 'pending_payment',
    checkoutUrl: result.checkoutUrl,
  });
}

export async function handlePaymentWebhook(req, res) {
  const signatureHeader = req.headers['x-signature'];
  const eventHeader = req.headers['x-event-name'];

  const result = await processPaymentWebhook({
    rawBody: req.body,
    signatureHeader,
    eventHeader,
  });

  res.status(200).json(result);
}
