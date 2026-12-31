import { prisma } from '../config/prisma.js';

export async function healthCheck(_req, res) {
  await prisma.$queryRaw`SELECT 1`;
  res.status(200).json({ ok: true });
}
