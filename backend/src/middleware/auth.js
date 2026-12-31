import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { unauthorized, forbidden } from '../utils/errors.js';

function extractBearerToken(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token || null;
}

async function resolveUserFromToken(token) {
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
      issuer: 'apexfrontlabs-api',
      audience: 'apexfrontlabs-web',
    });
  } catch {
    return null;
  }

  if (!payload || typeof payload.sub !== 'string') {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      emailVerifiedAt: true,
    },
  });

  return user ?? null;
}

export async function optionalAuth(req, _res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      req.user = null;
      return next();
    }
    req.user = await resolveUserFromToken(token);
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function requireAuth(req, _res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return next(unauthorized('Access token is required.', 'MISSING_ACCESS_TOKEN'));
    }
    const user = await resolveUserFromToken(token);
    if (!user) {
      return next(unauthorized('Access token is invalid or expired.', 'INVALID_ACCESS_TOKEN'));
    }
    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(unauthorized('Authentication required.', 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(forbidden('Insufficient permissions for this resource.', 'FORBIDDEN'));
    }
    return next();
  };
}

export const requireAdmin = requireRole('ADMIN');
