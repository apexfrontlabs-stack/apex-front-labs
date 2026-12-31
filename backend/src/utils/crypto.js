import crypto from 'node:crypto';
import { env } from '../config/env.js';

const LICENSE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function randomToken(byteLength = 48) {
  return crypto.randomBytes(byteLength).toString('base64url');
}

export function hashOpaqueToken(token, pepper) {
  return crypto.createHmac('sha256', pepper).update(String(token)).digest('hex');
}

export function hashRefreshToken(token) {
  return hashOpaqueToken(token, env.REFRESH_TOKEN_PEPPER);
}

export function hashEmailVerifyToken(token) {
  return hashOpaqueToken(token, env.EMAIL_VERIFY_SECRET);
}

export function timingSafeEqualHex(expectedHex, providedHex) {
  if (typeof expectedHex !== 'string' || typeof providedHex !== 'string') {
    return false;
  }
  if (!/^[a-f0-9]+$/i.test(expectedHex) || !/^[a-f0-9]+$/i.test(providedHex)) {
    return false;
  }
  const a = Buffer.from(expectedHex, 'hex');
  const b = Buffer.from(providedHex, 'hex');
  if (a.length !== b.length || a.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

export function verifyHmacSha256Hex(rawBodyBuffer, secret, signatureHeader) {
  if (!Buffer.isBuffer(rawBodyBuffer) || !secret || typeof signatureHeader !== 'string') {
    return false;
  }
  const digest = crypto.createHmac('sha256', secret).update(rawBodyBuffer).digest('hex');
  return timingSafeEqualHex(digest, signatureHeader.trim());
}

export function generateLicenseKey() {
  const segment = () => {
    let out = '';
    for (let i = 0; i < 4; i += 1) {
      out += LICENSE_ALPHABET[crypto.randomInt(0, LICENSE_ALPHABET.length)];
    }
    return out;
  };
  return `AFL-${segment()}-${segment()}-${segment()}`;
}

export function createLocalDownloadToken({ key, filename, exp }) {
  const payload = Buffer.from(JSON.stringify({ key, filename, exp }), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', env.LOCAL_DOWNLOAD_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyLocalDownloadToken(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', env.LOCAL_DOWNLOAD_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  const providedBuf = Buffer.from(providedSig, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return null;
  if (!crypto.timingSafeEqual(expectedBuf, providedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (
      !parsed ||
      typeof parsed.key !== 'string' ||
      typeof parsed.filename !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
