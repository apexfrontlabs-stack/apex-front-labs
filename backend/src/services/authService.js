import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import {
  randomToken,
  hashRefreshToken,
  hashEmailVerifyToken,
} from '../utils/crypto.js';
import { unauthorized, conflict } from '../utils/errors.js';
import { sendVerificationEmail } from './emailService.js';

const BCRYPT_ROUNDS = 12;
// Precomputed dummy hash for constant-time rejection when email is not found
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('dummy-timing-guard-password', BCRYPT_ROUNDS);

export function signAccessToken(user) {
  return jwt.sign(
    {
      role: user.role,
    },
    env.JWT_ACCESS_SECRET,
    {
      algorithm: 'HS256',
      subject: user.id,
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
      issuer: 'apexfrontlabs-api',
      audience: 'apexfrontlabs-web',
    }
  );
}

export function getRefreshCookieOptions() {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE_EFFECTIVE,
    sameSite: env.COOKIE_SAMESITE,
    ...(env.COOKIE_SAMESITE === 'none' && env.COOKIE_SECURE_EFFECTIVE
      ? { partitioned: true }
      : {}),
    path: '/api/auth',
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  };
}

export function getClearRefreshCookieOptions() {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE_EFFECTIVE,
    sameSite: env.COOKIE_SAMESITE,
    ...(env.COOKIE_SAMESITE === 'none' && env.COOKIE_SECURE_EFFECTIVE
      ? { partitioned: true }
      : {}),
    path: '/api/auth',
  };
}

async function issueRefreshToken({ userId, familyId = crypto.randomUUID() }, db = prisma) {
  const rawToken = randomToken(48);
  const tokenHash = hashRefreshToken(rawToken);
  const expiresAt = new Date(
    Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
  );

  await db.refreshToken.create({
    data: {
      tokenHash,
      familyId,
      userId,
      expiresAt,
    },
  });

  return rawToken;
}

export async function registerUser({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });
  if (existing) {
    throw conflict('An account with this email already exists.', {
      email: 'Email is already registered.',
    });
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const rawVerifyToken = randomToken(32);
  const verifyTokenHash = hashEmailVerifyToken(rawVerifyToken);
  const verifyExpiresAt = new Date(
    Date.now() + env.EMAIL_VERIFY_TTL_HOURS * 60 * 60 * 1000
  );

  // Registration always assigns BUYER regardless of any client input
  const { user, refreshToken } = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: 'BUYER',
        emailVerifiedAt: null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        emailVerifiedAt: true,
      },
    });

    await tx.emailVerificationToken.create({
      data: {
        tokenHash: verifyTokenHash,
        userId: createdUser.id,
        expiresAt: verifyExpiresAt,
      },
    });

    const rawRefresh = await issueRefreshToken({ userId: createdUser.id }, tx);
    return { user: createdUser, refreshToken: rawRefresh };
  });

  const verifyUrl = `${env.API_PUBLIC_URL}/api/auth/verify-email?token=${encodeURIComponent(rawVerifyToken)}`;
  // Fire email after transaction commits
  await sendVerificationEmail({ to: user.email, name: user.name, verifyUrl });

  return {
    accessToken: signAccessToken(user),
    refreshToken,
    user,
  };
}

export async function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  const userRecord = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  const passwordMatch = await bcrypt.compare(
    password,
    userRecord ? userRecord.passwordHash : DUMMY_PASSWORD_HASH
  );

  if (!userRecord || !passwordMatch) {
    throw unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const refreshToken = await issueRefreshToken({ userId: userRecord.id });

  const user = {
    id: userRecord.id,
    name: userRecord.name,
    email: userRecord.email,
    role: userRecord.role,
    emailVerifiedAt: userRecord.emailVerifiedAt,
  };

  return {
    accessToken: signAccessToken(user),
    refreshToken,
    user,
  };
}

export async function rotateRefreshToken(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') {
    throw unauthorized('Refresh token is missing.', 'INVALID_REFRESH_TOKEN');
  }

  const tokenHash = hashRefreshToken(rawToken);
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          emailVerifiedAt: true,
        },
      },
    },
  });

  if (!existing) {
    throw unauthorized('Refresh token is invalid.', 'INVALID_REFRESH_TOKEN');
  }

  // Reuse of a previously revoked token revokes the entire token family immediately
  if (existing.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { familyId: existing.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw unauthorized('Refresh token reuse detected. Please sign in again.', 'TOKEN_REUSED');
  }

  if (existing.expiresAt <= new Date()) {
    await prisma.refreshToken.updateMany({
      where: { id: existing.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw unauthorized('Refresh token has expired.', 'REFRESH_TOKEN_EXPIRED');
  }

  const nextRefreshToken = await prisma.$transaction(async (tx) => {
    const claimed = await tx.refreshToken.updateMany({
      where: {
        id: existing.id,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });

    if (claimed.count !== 1) {
      // Concurrent reuse attempt: revoke entire family
      await tx.refreshToken.updateMany({
        where: { familyId: existing.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw unauthorized('Refresh token reuse detected. Please sign in again.', 'TOKEN_REUSED');
    }

    return issueRefreshToken(
      { userId: existing.userId, familyId: existing.familyId },
      tx
    );
  });

  return {
    accessToken: signAccessToken(existing.user),
    refreshToken: nextRefreshToken,
    user: existing.user,
  };
}

export async function revokeRefreshFamily(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') return;
  const tokenHash = hashRefreshToken(rawToken);
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    select: { familyId: true },
  });
  if (!existing) return;

  await prisma.refreshToken.updateMany({
    where: { familyId: existing.familyId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function verifyEmailByToken(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') {
    return { verified: false, reason: 'missing' };
  }

  const tokenHash = hashEmailVerifyToken(rawToken);
  const record = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: { id: true, email: true, emailVerifiedAt: true },
      },
    },
  });

  if (!record || record.usedAt || record.expiresAt <= new Date()) {
    return { verified: false, reason: 'invalid_or_expired' };
  }

  const now = new Date();
  const success = await prisma.$transaction(async (tx) => {
    const claimed = await tx.emailVerificationToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: now },
    });
    if (claimed.count !== 1) return false;

    await tx.user.update({
      where: { id: record.userId },
      data: {
        emailVerifiedAt: record.user.emailVerifiedAt ?? now,
      },
    });

    // Only link pre-existing email-granted licenses & orders AFTER email verification
    await tx.license.updateMany({
      where: {
        buyerEmail: record.user.email,
        userId: null,
      },
      data: {
        userId: record.userId,
      },
    });

    await tx.order.updateMany({
      where: {
        buyerEmail: record.user.email,
        userId: null,
      },
      data: {
        userId: record.userId,
      },
    });

    return true;
  });

  return success ? { verified: true } : { verified: false, reason: 'already_used' };
}
