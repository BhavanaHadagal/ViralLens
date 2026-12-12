import { createReadStream, createWriteStream } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import mongoose from 'mongoose';
import { AppError } from './appError.js';
import { resolveSafeStoragePath } from './fileSecurity.js';

const BUCKET_NAME = 'pdfs';

function getBucket(): InstanceType<typeof mongoose.mongo.GridFSBucket> {
  const db = mongoose.connection.db;
  if (!db) {
    throw new AppError(503, 'Database is not connected.', 'DB_NOT_CONNECTED');
  }
  return new mongoose.mongo.GridFSBucket(db, { bucketName: BUCKET_NAME });
}

export async function persistPdfToGridFs(storedName: string, filePath: string): Promise<void> {
  const bucket = getBucket();
  const existing = await bucket.find({ filename: storedName }).toArray();
  await Promise.all(existing.map((file) => bucket.delete(file._id)));

  await new Promise<void>((resolve, reject) => {
    const read = createReadStream(filePath);
    const write = bucket.openUploadStream(storedName, {
      contentType: 'application/pdf',
      metadata: { storedName },
    });
    read.on('error', reject);
    write.on('error', reject);
    write.on('finish', () => resolve());
    read.pipe(write);
  });
}

export async function deletePdfFromGridFs(storedName: string): Promise<void> {
  if (!mongoose.connection.db) return;
  const bucket = getBucket();
  const files = await bucket.find({ filename: storedName }).toArray();
  await Promise.all(files.map((file) => bucket.delete(file._id)));
}

export async function ensureLocalPdf(storedName: string): Promise<string> {
  const filePath = resolveSafeStoragePath(storedName);
  try {
    await fs.access(filePath);
    return filePath;
  } catch {
    // Restore from MongoDB after an ephemeral disk reset (e.g. Render).
  }

  if (!mongoose.connection.db) {
    throw new AppError(404, 'Stored PDF file could not be found.', 'FILE_NOT_FOUND');
  }

  const bucket = getBucket();
  const files = await bucket.find({ filename: storedName }).limit(1).toArray();
  if (files.length === 0) {
    throw new AppError(
      404,
      'This PDF is no longer on the server. Upload the file again to restore preview.',
      'FILE_NOT_FOUND',
    );
  }

  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await pipeline(bucket.openDownloadStreamByName(storedName), createWriteStream(filePath));
  return filePath;
}
