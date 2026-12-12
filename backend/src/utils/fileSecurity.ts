import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import { AppError } from './appError.js';

const SAFE_STORED_NAME_REGEX = /^[a-f0-9-]+\.pdf$/i;

export function sanitizeDisplayFilename(rawName: string): string {
  const baseName = path.basename(rawName || 'document.pdf');
  const cleaned = baseName
    .replace(/[\x00-\x1f\x7f<>:"/\\|?*]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim();

  const truncated = cleaned.slice(0, 200) || 'document.pdf';
  if (truncated.toLowerCase().endsWith('.pdf')) {
    return truncated;
  }
  return `${truncated}.pdf`;
}

export function generateStoredPdfFilename(): string {
  return `${crypto.randomUUID()}.pdf`;
}

export function resolveSafeStoragePath(storedName: string): string {
  if (!SAFE_STORED_NAME_REGEX.test(storedName)) {
    throw new AppError(400, 'Invalid stored filename.', 'INVALID_STORAGE_KEY');
  }

  const rootDir = path.resolve(env.UPLOAD_DIR_ABS);
  const resolved = path.resolve(rootDir, storedName);

  if (!resolved.startsWith(rootDir + path.sep)) {
    throw new AppError(400, 'Unsafe storage path detected.', 'PATH_TRAVERSAL_BLOCKED');
  }

  return resolved;
}

export async function ensureUploadDir(): Promise<void> {
  await fs.mkdir(env.UPLOAD_DIR_ABS, { recursive: true });
}

export async function validatePdfMagicBytes(filePath: string): Promise<void> {
  const handle = await fs.open(filePath, 'r');
  try {
    const stat = await handle.stat();
    if (stat.size === 0) {
      throw new AppError(400, 'Uploaded PDF file is empty (0 bytes).', 'EMPTY_FILE');
    }

    const headerLen = Math.min(stat.size, 1024);
    const buffer = Buffer.alloc(headerLen);
    await handle.read(buffer, 0, headerLen, 0);

    const headerText = buffer.toString('latin1');
    if (!headerText.includes('%PDF-')) {
      throw new AppError(
        400,
        'Invalid file content. Only genuine PDF documents are allowed.',
        'INVALID_PDF_CONTENT',
      );
    }
  } finally {
    await handle.close();
  }
}

export async function computeSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', (err) => reject(err));
  });
}

export async function safeDeleteStoredFile(storedName: string | undefined | null): Promise<void> {
  if (!storedName) return;
  try {
    const filePath = resolveSafeStoragePath(storedName);
    await fs.unlink(filePath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code !== 'ENOENT') {
      // Ignore path validation errors during cleanup only if it wasn't a valid stored key
      if (err instanceof AppError) return;
      throw err;
    }
  }

  const { deletePdfFromGridFs } = await import('./gridFsStorage.js');
  await deletePdfFromGridFs(storedName);
}

