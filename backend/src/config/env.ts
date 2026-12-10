import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const isTestEnv = process.env.NODE_ENV === 'test';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: isTestEnv
    ? z.string().default('mongodb://127.0.0.1:27017/virallens_test')
    : z.string().min(1, 'MONGODB_URI is required. Set it in backend/.env.'),
  JWT_SECRET: isTestEnv
    ? z.string().default('test-only-jwt-secret-key-minimum-32-chars')
    : z.string().min(16, 'JWT_SECRET must be at least 16 characters long.'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  GEMINI_API_KEY: isTestEnv
    ? z.string().default('test-gemini-api-key')
    : z.string().min(1, 'GEMINI_API_KEY is required. Set it in backend/.env.'),
  EMBEDDING_MODEL: z.string().min(1).default('gemini-embedding-001'),
  EMBEDDING_DIMENSIONS: z.coerce.number().int().min(128).max(3072).default(768),
  LLM_MODEL: z.string().min(1).default('gemini-2.5-flash'),
  VECTOR_INDEX_NAME: z.string().min(1).default('vector_index'),
  FRONTEND_URL: z.string().url().default('http://localhost:3000'),
  UPLOAD_DIR: z.string().min(1).default('./uploads'),
  MAX_FILE_SIZE_MB: z.coerce.number().min(1).max(100).default(20),
  CHUNK_SIZE: z.coerce.number().int().min(200).max(4000).default(1000),
  CHUNK_OVERLAP: z.coerce.number().int().min(0).max(1000).default(200),
  MIN_VECTOR_SCORE: z.coerce.number().min(0).max(1).default(0.62),
});

function loadEnv() {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${formatted}`);
  }

  const data = parsed.data;
  if (data.CHUNK_OVERLAP >= data.CHUNK_SIZE) {
    throw new Error('Invalid environment configuration: CHUNK_OVERLAP must be smaller than CHUNK_SIZE.');
  }

  return {
    ...data,
    UPLOAD_DIR_ABS: path.resolve(process.cwd(), data.UPLOAD_DIR),
    MAX_FILE_SIZE_BYTES: Math.floor(data.MAX_FILE_SIZE_MB * 1024 * 1024),
  };
}

export const env = loadEnv();
export type AppEnv = typeof env;

