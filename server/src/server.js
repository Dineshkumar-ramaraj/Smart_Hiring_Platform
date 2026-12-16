import { env } from './config/env.js';
import { connectPostgres, disconnectPostgres } from './config/postgres.js';
import { connectMongo, disconnectMongo } from './config/mongo.js';
import { createApp } from './app.js';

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
  const server = app.listen(env.PORT, () => {
    console.log(`[Server] Running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (signal) => {
    console.log(`[Server] ${signal} received. Shutting down gracefully...`);
    server.close(async () => {
      await Promise.allSettled([disconnectPostgres(), disconnectMongo()]);
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap();
