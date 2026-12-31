import { prisma } from '../config/prisma.js';
import { serializeOfferStrip } from '../utils/serializers.js';

const DEFAULT_OFFER_ID = 'default';

export async function getOfferStrip(_req, res) {
  let strip = await prisma.offerStrip.findUnique({
    where: { id: DEFAULT_OFFER_ID },
  });

  if (!strip) {
    strip = {
      id: DEFAULT_OFFER_ID,
      isActive: false,
      badge: '',
      text: '',
      couponCode: null,
      linkText: null,
      linkUrl: null,
      updatedAt: new Date(),
    };
  }

  res.status(200).json(serializeOfferStrip(strip));
}

export async function updateOfferStrip(req, res) {
  const { isActive, badge, text, couponCode, linkText, linkUrl } = req.body;

  const updated = await prisma.offerStrip.upsert({
    where: { id: DEFAULT_OFFER_ID },
    update: {
      isActive,
      badge,
      text,
      couponCode: couponCode ? couponCode.toUpperCase() : null,
      linkText: linkText || null,
      linkUrl: linkUrl || null,
    },
    create: {
      id: DEFAULT_OFFER_ID,
      isActive,
      badge,
      text,
      couponCode: couponCode ? couponCode.toUpperCase() : null,
      linkText: linkText || null,
      linkUrl: linkUrl || null,
    },
  });

  res.status(200).json(serializeOfferStrip(updated));
}
