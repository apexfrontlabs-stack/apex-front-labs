import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const BCRYPT_ROUNDS = 12;

function getRequiredSeedConfig() {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME?.trim() || 'ApexFrontLabs Admin';

  if (!adminEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
    throw new Error('ADMIN_EMAIL must be set to a valid email address before seeding.');
  }

  if (!adminPassword || adminPassword.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters long before seeding.');
  }

  return { adminEmail, adminPassword, adminName };
}

async function main() {
  const { adminEmail, adminPassword, adminName } = getRequiredSeedConfig();
  const passwordHash = await bcrypt.hash(adminPassword, BCRYPT_ROUNDS);

  // Idempotent admin user (already verified)
  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (existingAdmin) {
    await prisma.user.update({
      where: { id: existingAdmin.id },
      data: {
        name: adminName,
        role: 'ADMIN',
        emailVerifiedAt: existingAdmin.emailVerifiedAt ?? new Date(),
      },
    });
  } else {
    await prisma.user.create({
      data: {
        name: adminName,
        email: adminEmail,
        passwordHash,
        role: 'ADMIN',
        emailVerifiedAt: new Date(),
      },
    });
  }

  // Idempotent default offer strip
  await prisma.offerStrip.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      isActive: true,
      badge: 'NEW LAUNCH',
      text: 'Get 25% OFF any multilingual React + Tailwind template — Use code LAUNCH25',
      couponCode: 'LAUNCH25',
      linkText: 'View Deals',
      linkUrl: '/templates',
    },
  });

  // Idempotent LAUNCH25 coupon
  await prisma.coupon.upsert({
    where: { code: 'LAUNCH25' },
    update: {},
    create: {
      code: 'LAUNCH25',
      discountPercent: 25,
      maxUses: 500,
      isActive: true,
    },
  });

  console.log('Seed completed successfully (admin user, offer strip, LAUNCH25 coupon).');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err?.message || err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
