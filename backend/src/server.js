import { env } from './config/env.js';
import { prisma, disconnectPrisma } from './config/prisma.js';
import { ensureLocalUploadDirs } from './config/storage.js';
import app from './app.js';

let server;

async function start() {
  await ensureLocalUploadDirs();
  await prisma.$connect();

  server = app.listen(env.PORT, () => {
    console.log(
      `ApexFrontLabs API listening on port ${env.PORT} (${env.NODE_ENV}) — allowed origin: ${env.FRONTEND_URL}`
    );
  });
}

async function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectPrisma();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('[UnhandledRejection]', reason instanceof Error ? reason.message : 'Unknown error');
});

start().catch(async (err) => {
  console.error('Failed to start server:', err?.message || err);
  await disconnectPrisma();
  process.exit(1);
});
