import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.__prismaClient ||
  new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env.NODE_ENV !== 'production') {
  globalForPrisma.__prismaClient = prisma;
}

export async function connectPostgres() {
  await prisma.$connect();
}

export async function checkPostgresHealth() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { status: 'up' };
  } catch (error) {
    return { status: 'down', message: error.message };
  }
}

export async function disconnectPostgres() {
  await prisma.$disconnect();
}
