import fs from 'node:fs/promises';
import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';

async function startServer() {
  await fs.mkdir(env.UPLOAD_DIR_ABS, { recursive: true });
  await connectDatabase(env.MONGODB_URI);

  const app = createApp();

  const server = app.listen(env.PORT, () => {
    logger.info(`ViralLens backend listening on port ${env.PORT}`, {
      env: env.NODE_ENV,
      uploadDir: env.UPLOAD_DIR_ABS,
    });
  });

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully`);
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startServer().catch((error) => {
  logger.error('Failed to start server', { message: (error as Error).message });
  process.exit(1);
});

