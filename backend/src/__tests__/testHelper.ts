import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongoServer: MongoMemoryServer | null = null;

export async function setupTestDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
}

export async function clearTestDatabase(): Promise<void> {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }

  const db = mongoose.connection.db;
  if (db) {
    await db.collection('pdfs.files').deleteMany({}).catch(() => undefined);
    await db.collection('pdfs.chunks').deleteMany({}).catch(() => undefined);
  }
}

export async function teardownTestDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}

export async function cleanUploadDir(uploadDir: string): Promise<void> {
  try {
    const entries = await fs.readdir(uploadDir);
    await Promise.all(
      entries.map((entry) => fs.rm(path.join(uploadDir, entry), { recursive: true, force: true })),
    );
  } catch {
    // Directory may not exist yet
  }
}

