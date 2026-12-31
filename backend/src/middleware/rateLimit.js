import rateLimit from 'express-rate-limit';
import { formatErrorResponse } from '../utils/errors.js';

function createLimiter({ windowMs, max, code, message }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json(formatErrorResponse(code, message));
    },
  });
}

export const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  code: 'RATE_LIMITED',
  message: 'Too many authentication attempts. Please try again later.',
});

export const couponLimiter = createLimiter({
  windowMs: 5 * 60 * 1000,
  max: 30,
  code: 'RATE_LIMITED',
  message: 'Too many coupon validation requests. Please wait a moment.',
});

export const leadLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  code: 'RATE_LIMITED',
  message: 'Too many inquiries submitted. Please try again shortly.',
});

export const checkoutLimiter = createLimiter({
  windowMs: 10 * 60 * 1000,
  max: 20,
  code: 'RATE_LIMITED',
  message: 'Too many checkout requests. Please try again shortly.',
});
