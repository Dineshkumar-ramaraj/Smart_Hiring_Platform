import mongoose from 'mongoose';
import { env } from './env.js';

let isMongoConnected = false;

export async function connectMongo() {
  if (!env.MONGODB_URI) {
    console.warn('[MongoDB] MONGODB_URI not configured; running without optional MongoDB telemetry.');
    return false;
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    isMongoConnected = true;
    return true;
  } catch (error) {
    isMongoConnected = false;
    console.warn(`[MongoDB] Connection unavailable (${error.message}). Core PostgreSQL workflows remain active.`);
    return false;
  }
}

export function getMongoStatus() {
  return mongoose.connection.readyState === 1 && isMongoConnected
    ? { status: 'up' }
    : { status: 'degraded' };
}

export async function disconnectMongo() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isMongoConnected = false;
  }
}
