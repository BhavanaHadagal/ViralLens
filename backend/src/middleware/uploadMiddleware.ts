import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/appError.js';
import { generateStoredPdfFilename } from '../utils/fileSecurity.js';

const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'application/x-pdf']);

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    fs.mkdirSync(env.UPLOAD_DIR_ABS, { recursive: true });
    cb(null, env.UPLOAD_DIR_ABS);
  },
  filename(_req, _file, cb) {
    cb(null, generateStoredPdfFilename());
  },
});

function pdfFileFilter(
  _req: Express.Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback,
): void {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  if (ext !== '.pdf' || !ALLOWED_MIME_TYPES.has(mime)) {
    cb(new AppError(400, 'Only PDF files (.pdf) are supported.', 'INVALID_FILE_TYPE'));
    return;
  }

  cb(null, true);
}

export const pdfUploadMiddleware = multer({
  storage,
  fileFilter: pdfFileFilter,
  limits: {
    fileSize: env.MAX_FILE_SIZE_BYTES,
    files: 1,
  },
}).single('file');

