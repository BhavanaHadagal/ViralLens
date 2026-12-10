import fs from 'node:fs/promises';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import {
  deleteUserDocument,
  getUserDocumentById,
  getUserDocumentFileDetails,
  listUserDocuments,
  replaceDocumentVersion,
  retryFailedDocument,
  uploadAndQueueDocument,
} from '../services/documentService.js';
import { AppError } from '../utils/appError.js';

export async function uploadDocument(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.', 'UNAUTHORIZED');
  }
  if (!req.file) {
    throw new AppError(400, 'No PDF file uploaded. Attach a file under the "file" field.', 'FILE_REQUIRED');
  }

  const document = await uploadAndQueueDocument({
    userId: req.user.userId,
    file: req.file,
  });

  res.status(201).json({
    success: true,
    data: { document },
  });
}

export async function listDocuments(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.', 'UNAUTHORIZED');
  }

  const documents = await listUserDocuments(req.user.userId);
  res.status(200).json({
    success: true,
    data: { documents },
  });
}

export async function getDocument(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.', 'UNAUTHORIZED');
  }

  const document = await getUserDocumentById(req.user.userId, req.params.id);
  res.status(200).json({
    success: true,
    data: { document },
  });
}

export async function streamDocumentFile(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.', 'UNAUTHORIZED');
  }

  const { filePath, originalName, mimeType } = await getUserDocumentFileDetails(
    req.user.userId,
    req.params.id,
  );

  try {
    await fs.access(filePath);
  } catch {
    throw new AppError(404, 'Stored PDF file could not be found.', 'FILE_NOT_FOUND');
  }

  const safeHeaderName = originalName.replace(/["\r\n]/g, '_');
  res.setHeader('Content-Type', mimeType || 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${safeHeaderName}"`);
  res.sendFile(filePath);
}

export async function replaceDocument(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.', 'UNAUTHORIZED');
  }
  if (!req.file) {
    throw new AppError(400, 'No replacement PDF file uploaded.', 'FILE_REQUIRED');
  }

  const result = await replaceDocumentVersion({
    userId: req.user.userId,
    documentId: req.params.id,
    file: req.file,
  });

  res.status(202).json({
    success: true,
    data: {
      document: result.activeDocument,
      replacementVersion: result.replacementVersion,
      message: `Version ${result.replacementVersion} is processing. The current active version remains searchable until processing succeeds.`,
    },
  });
}

export async function retryDocument(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.', 'UNAUTHORIZED');
  }

  const document = await retryFailedDocument({
    userId: req.user.userId,
    documentId: req.params.id,
  });

  res.status(202).json({
    success: true,
    data: { document },
  });
}

export async function removeDocument(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.', 'UNAUTHORIZED');
  }

  await deleteUserDocument(req.user.userId, req.params.id);
  res.status(200).json({
    success: true,
    data: { message: 'Document and all associated chunks and embeddings deleted.' },
  });
}

