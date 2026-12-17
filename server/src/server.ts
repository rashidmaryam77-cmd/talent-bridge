import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(
    `[TalentBridge AI API] Listening on http://localhost:${env.PORT} (${env.NODE_ENV})`
  );
});

const shutdown = async (signal: string) => {
  console.log(`[TalentBridge AI API] Received ${signal}, shutting down...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
