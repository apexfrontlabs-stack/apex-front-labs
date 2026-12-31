import { Prisma } from '@prisma/client';
import { generateLicenseKey } from '../utils/crypto.js';

const MAX_KEY_ATTEMPTS = 10;

export async function createLicenseWithUniqueKey(data, tx) {
  for (let attempt = 1; attempt <= MAX_KEY_ATTEMPTS; attempt += 1) {
    const licenseKey = generateLicenseKey();
    try {
      return await tx.license.create({
        data: {
          ...data,
          licenseKey,
        },
      });
    } catch (err) {
      const isUniqueViolation =
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002';
      if (!isUniqueViolation || attempt === MAX_KEY_ATTEMPTS) {
        throw err;
      }
    }
  }
  throw new Error('Unable to generate a unique license key.');
}
