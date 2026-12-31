import { env } from '../config/env.js';
import { forbidden } from '../utils/errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function csrfProtection(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  // Payment webhook is exempt and authenticated strictly via HMAC-SHA256 signature
  if (req.path === '/webhooks/payments' || req.originalUrl?.split('?')[0] === '/api/webhooks/payments') {
    return next();
  }

  const originHeader = req.headers.origin;
  const requestedWithHeader = req.headers['x-requested-with'];

  if (!originHeader || typeof originHeader !== 'string') {
    return next(forbidden('Missing Origin header.', 'CSRF_ORIGIN_REQUIRED'));
  }

  let normalizedOrigin;
  try {
    normalizedOrigin = new URL(originHeader).origin;
  } catch {
    return next(forbidden('Malformed Origin header.', 'CSRF_ORIGIN_INVALID'));
  }

  if (normalizedOrigin !== env.FRONTEND_URL) {
    return next(forbidden('Origin is not allowed.', 'CSRF_ORIGIN_MISMATCH'));
  }

  if (
    !requestedWithHeader ||
    typeof requestedWithHeader !== 'string' ||
    !requestedWithHeader.trim()
  ) {
    return next(
      forbidden('Missing X-Requested-With header.', 'CSRF_HEADER_REQUIRED')
    );
  }

  return next();
}
