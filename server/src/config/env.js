import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

const currentEnv = process.env.NODE_ENV || 'development';
const envFiles = [`.env.${currentEnv}.local`, `.env.${currentEnv}`, '.env.local', '.env'];

for (const file of envFiles) {
  const fullPath = path.resolve(process.cwd(), file);
  if (fs.existsSync(fullPath)) {
    dotenv.config({ path: fullPath, quiet: true });
  }
}

const isTest = currentEnv === 'test';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: isTest
    ? z.string().default('postgresql://postgres:postgres@localhost:5432/ai_mock_test')
    : z.string().min(1, 'DATABASE_URL is required'),
  MONGODB_URI: z.string().optional().default(''),
  JWT_SECRET: isTest
    ? z.string().default('test_jwt_secret_key_for_automated_tests_only_12345')
    : z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECRET: isTest
    ? z.string().default('test_cookie_secret_key_for_tests_only_12345')
    : z.string().min(16, 'COOKIE_SECRET must be at least 16 characters'),
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  AI_SERVICE_URL: z.string().url().default('http://localhost:8000'),
  AI_INTERNAL_SECRET: isTest
    ? z.string().default('test_ai_internal_secret_1234567890')
    : z.string().min(16, 'AI_INTERNAL_SECRET must be at least 16 characters'),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(45000),
  AI_STREAM_TIMEOUT_MS: z.coerce.number().int().positive().default(60000),
  JUDGE0_API_URL: z.string().optional().default(''),
  JUDGE0_API_KEY: z.string().optional().default(''),
  JUDGE0_API_HOST: z.string().optional().default(''),
  FILE_STORAGE_PROVIDER: z.enum(['local', 's3']).default('local'),
  LOCAL_STORAGE_DIR: z.string().default('./storage'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (parsed.data.NODE_ENV === 'production') {
  const secretFields = ['JWT_SECRET', 'COOKIE_SECRET', 'AI_INTERNAL_SECRET'];
  for (const field of secretFields) {
    const val = parsed.data[field];
    if (val.length < 32 || val.includes('change_this')) {
      console.error(`Insecure production configuration for ${field}`);
      process.exit(1);
    }
  }
}

export const env = parsed.data;
