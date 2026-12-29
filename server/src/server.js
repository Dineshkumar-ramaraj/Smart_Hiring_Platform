import { env } from './config/env.js';
import { connectPostgres, disconnectPostgres } from './config/postgres.js';
import { connectMongo, disconnectMongo } from './config/mongo.js';
import { createApp } from './app.js';

let activeServer = null;
let isShuttingDown = false;

async function shutdown(signal, exitCode = 0) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`[Server] ${signal} received. Shutting down gracefully...`);

  const forceTimer = setTimeout(() => {
    console.error('[Server] Forced shutdown after timeout');
    process.exit(exitCode || 1);
  }, 10000);
  forceTimer.unref?.();

  try {
    if (activeServer) {
      await new Promise((resolve) => activeServer.close(() => resolve()));
    }
    await Promise.allSettled([disconnectPostgres(), disconnectMongo()]);
  } finally {
    clearTimeout(forceTimer);
    process.exit(exitCode);
  }
}

process.on('unhandledRejection', (reason) => {
  console.error('[Process] Unhandled Promise Rejection:', reason instanceof Error ? reason.message : String(reason));
});

process.on('uncaughtException', (error) => {
  console.error('[Process] Uncaught Exception:', error?.message || String(error));
  shutdown('uncaughtException', 1);
});

async function bootstrap() {
  try {
    await connectPostgres();
    console.log('[PostgreSQL] Connected via Prisma');
  } catch (error) {
    console.error('[PostgreSQL] Startup connection failed:', error.message);
    process.exit(1);
  }

  // MongoDB is non-blocking so core workflows continue if temporarily unavailable
  await connectMongo();

  const app = createApp();
  activeServer = app.listen(env.PORT, () => {
    console.log(`[Server] Running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  process.on('SIGINT', () => shutdown('SIGINT', 0));
  process.on('SIGTERM', () => shutdown('SIGTERM', 0));
}

bootstrap();
