import mongoose from 'mongoose';
import { DocumentModel, type IDocument } from '../models/Document.js';
import { DocumentChunkModel } from '../models/DocumentChunk.js';
import { AppError } from '../utils/appError.js';
import {
  computeSha256,
  resolveSafeStoragePath,
  safeDeleteStoredFile,
  sanitizeDisplayFilename,
  validatePdfMagicBytes,
} from '../utils/fileSecurity.js';
import { ensureLocalPdf, persistPdfToGridFs } from '../utils/gridFsStorage.js';
import { logger } from '../utils/logger.js';
import { getAIProvider } from './aiService.js';
import { chunkExtractedPages } from './chunkingService.js';
import { extractPdfPages, type ExtractedPage } from './pdfService.js';

export interface SafeDocumentDTO {
  id: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  status: IDocument['status'];
  processingStage?: string;
  contentHash: string;
  version: number;
  versionGroupId: string;
  isActive: boolean;
  pageCount: number;
  chunkCount: number;
  errorMessage: string | null;
  lastReplacementAttempt: IDocument['lastReplacementAttempt'] | null;
  createdAt: Date;
  updatedAt: Date;
}

const pendingTasks = new Map<string, Promise<void>>();

export function toSafeDocument(doc: IDocument): SafeDocumentDTO {
  return {
    id: doc._id.toString(),
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    fileSize: doc.fileSize,
    status: doc.status,
    processingStage: doc.processingStage,
    contentHash: doc.contentHash,
    version: doc.version,
    versionGroupId: doc.versionGroupId.toString(),
    isActive: doc.isActive,
    pageCount: doc.pageCount,
    chunkCount: doc.chunkCount,
    errorMessage: doc.errorMessage ?? null,
    lastReplacementAttempt: doc.lastReplacementAttempt ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function trackBackgroundTask(key: string, task: Promise<void>): void {
  pendingTasks.set(key, task);
  void task.finally(() => {
    pendingTasks.delete(key);
  });
}

export async function waitForPendingDocumentTasks(): Promise<void> {
  const tasks = Array.from(pendingTasks.values());
  if (tasks.length > 0) {
    await Promise.allSettled(tasks);
  }
}

async function runWithOptionalTransaction(
  operation: (session: mongoose.ClientSession | null) => Promise<void>,
): Promise<void> {
  let session: mongoose.ClientSession | null = null;
  try {
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      await operation(session);
    });
  } catch (error) {
    const msg = (error as Error)?.message || '';
    const isUnsupportedTxn =
      msg.includes('Transaction numbers are only allowed on a replica set member or mongos') ||
      msg.includes('sessions are not supported');
    if (isUnsupportedTxn) {
      await operation(null);
      return;
    }
    throw error;
  } finally {
    if (session) {
      await session.endSession();
    }
  }
}

async function extractChunkAndEmbed(doc: IDocument): Promise<{
  pageCount: number;
  chunks: Array<{
    userId: mongoose.Types.ObjectId;
    documentId: mongoose.Types.ObjectId;
    isActive: boolean;
    content: string;
    pageNumber: number;
    chunkIndex: number;
    embedding: number[];
    metadata: {
      documentName: string;
      version: number;
      hasTable: boolean;
      charCount: number;
    };
  }>;
}> {
  const safePath = resolveSafeStoragePath(doc.storedName);

  await DocumentModel.updateOne(
    { _id: doc._id },
    { $set: { processingStage: 'extracting' } },
  );

  let pageCount = 0;
  let pages: ExtractedPage[] = [];

  try {
    const extraction = await extractPdfPages(safePath);
    pageCount = extraction.pageCount;
    pages = extraction.pages;
  } catch (error) {
    const ai = getAIProvider();
    if (
      error instanceof AppError &&
      error.code === 'SCANNED_PDF_NO_TEXT' &&
      typeof ai.extractScannedPdfPages === 'function'
    ) {
      const details = (error.details ?? {}) as { pageCount?: number };
      pageCount = details.pageCount ?? 1;

      await DocumentModel.updateOne(
        { _id: doc._id },
        { $set: { processingStage: 'ocr' } },
      );

      pages = await ai.extractScannedPdfPages(safePath, pageCount);
      if (pages.length === 0) {
        throw new AppError(
          422,
          'This PDF appears to be a scanned image with no readable text.',
          'SCANNED_PDF_OCR_EMPTY',
        );
      }
    } else {
      throw error;
    }
  }

  await DocumentModel.updateOne(
    { _id: doc._id },
    { $set: { processingStage: 'chunking' } },
  );

  const drafts = chunkExtractedPages(pages);
  if (drafts.length === 0) {
    throw new AppError(422, 'Document produced zero text chunks after extraction.', 'EMPTY_CHUNKS');
  }

  await DocumentModel.updateOne(
    { _id: doc._id },
    { $set: { processingStage: 'embedding' } },
  );

  const vectors = await getAIProvider().embedDocuments(
    drafts.map((d) => d.content),
    doc.originalName,
  );

  const chunks = drafts.map((draft, index) => ({
    userId: doc.userId,
    documentId: doc._id,
    isActive: false,
    content: draft.content,
    pageNumber: draft.pageNumber,
    chunkIndex: draft.chunkIndex,
    embedding: vectors[index],
    metadata: {
      documentName: doc.originalName,
      version: doc.version,
      hasTable: draft.hasTable,
      charCount: draft.charCount,
    },
  }));

  return {
    pageCount,
    chunks,
  };
}

async function processNewDocument(documentId: string): Promise<void> {
  if (mongoose.connection.readyState !== 1) return;

  const doc = await DocumentModel.findById(documentId);
  if (!doc) return;

  try {
    const { pageCount, chunks } = await extractChunkAndEmbed(doc);

    const activeChunks = chunks.map((chunk) => ({ ...chunk, isActive: true }));
    await DocumentChunkModel.insertMany(activeChunks, { ordered: true });

    await DocumentModel.updateOne(
      { _id: doc._id },
      {
        $set: {
          status: 'ready',
          processingStage: 'completed',
          isActive: true,
          pageCount,
          chunkCount: activeChunks.length,
          errorMessage: null,
        },
      },
    );

    logger.info('Document processing completed', {
      documentId,
      pageCount,
      chunkCount: activeChunks.length,
      version: doc.version,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Document processing failed unexpectedly.';

    logger.error('Document processing failed', { documentId, message });

    if (mongoose.connection.readyState === 1) {
      await DocumentChunkModel.deleteMany({ documentId: doc._id }).catch(() => undefined);
      await DocumentModel.updateOne(
        { _id: doc._id },
        {
          $set: {
            status: 'failed',
            processingStage: 'failed',
            chunkCount: 0,
            errorMessage: message,
          },
        },
      ).catch(() => undefined);
    }
  }
}

async function processReplacementDocument(
  previousDocumentId: string,
  stagingDocumentId: string,
): Promise<void> {
  if (mongoose.connection.readyState !== 1) return;

  const stagingDoc = await DocumentModel.findById(stagingDocumentId);
  const previousDoc = await DocumentModel.findById(previousDocumentId);
  if (!stagingDoc || !previousDoc) return;

  try {
    const { pageCount, chunks } = await extractChunkAndEmbed(stagingDoc);

    // Insert staging chunks with isActive: false so retrieval never sees a partial version
    await DocumentChunkModel.insertMany(chunks, { ordered: true });

    // Atomic cutover from previous active version to the newly processed version
    await runWithOptionalTransaction(async (session) => {
      const opts = session ? { session } : {};

      await DocumentChunkModel.updateMany(
        { documentId: stagingDoc._id },
        { $set: { isActive: true } },
        opts,
      );

      await DocumentModel.updateOne(
        { _id: stagingDoc._id },
        {
          $set: {
            isActive: true,
            status: 'ready',
            processingStage: 'completed',
            pageCount,
            chunkCount: chunks.length,
            errorMessage: null,
            lastReplacementAttempt: null,
          },
        },
        opts,
      );

      await DocumentChunkModel.updateMany(
        { documentId: previousDoc._id },
        { $set: { isActive: false } },
        opts,
      );

      await DocumentModel.updateOne(
        { _id: previousDoc._id },
        {
          $set: {
            isActive: false,
            lastReplacementAttempt: null,
          },
        },
        opts,
      );
    });

    // Clean up outdated embeddings and obsolete stored PDF according to retention policy
    await DocumentChunkModel.deleteMany({ documentId: previousDoc._id }).catch((err) => {
      logger.warn('Failed to delete superseded chunks after replacement', {
        previousDocumentId,
        message: (err as Error).message,
      });
    });
    await safeDeleteStoredFile(previousDoc.storedName).catch((err) => {
      logger.warn('Failed to delete superseded PDF file after replacement', {
        previousDocumentId,
        message: (err as Error).message,
      });
    });

    logger.info('Document replacement cutover completed', {
      previousDocumentId,
      newDocumentId: stagingDocumentId,
      version: stagingDoc.version,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Replacement document processing failed.';

    logger.error('Document replacement failed; preserving active version', {
      previousDocumentId,
      stagingDocumentId,
      message,
    });

    if (mongoose.connection.readyState === 1) {
      await DocumentChunkModel.deleteMany({ documentId: stagingDoc._id }).catch(() => undefined);
      await safeDeleteStoredFile(stagingDoc.storedName).catch(() => undefined);

      await DocumentModel.updateOne(
        { _id: stagingDoc._id },
        {
          $set: {
            isActive: false,
            status: 'failed',
            processingStage: 'failed',
            errorMessage: message,
          },
        },
      ).catch(() => undefined);

      await DocumentModel.updateOne(
        { _id: previousDoc._id },
        {
          $set: {
            lastReplacementAttempt: {
              version: stagingDoc.version,
              status: 'failed',
              errorMessage: message,
              attemptedAt: new Date(),
            },
          },
        },
      ).catch(() => undefined);
    }
  }
}

export async function uploadAndQueueDocument(params: {
  userId: string;
  file: Express.Multer.File;
}): Promise<SafeDocumentDTO> {
  const { userId, file } = params;
  const userObjectId = new mongoose.Types.ObjectId(userId);

  try {
    await validatePdfMagicBytes(file.path);
  } catch (error) {
    await safeDeleteStoredFile(file.filename).catch(() => undefined);
    throw error;
  }

  const contentHash = await computeSha256(file.path);

  const duplicate = await DocumentModel.findOne({
    userId: userObjectId,
    contentHash,
    isActive: true,
  });

  if (duplicate) {
    await safeDeleteStoredFile(file.filename).catch(() => undefined);
    throw new AppError(
      409,
      `This exact PDF is already uploaded as "${duplicate.originalName}" (v${duplicate.version}).`,
      'DUPLICATE_DOCUMENT',
      { existingDocumentId: duplicate._id.toString() },
    );
  }

  try {
    await persistPdfToGridFs(file.filename, file.path);
  } catch (error) {
    await safeDeleteStoredFile(file.filename).catch(() => undefined);
    throw error;
  }

  const docId = new mongoose.Types.ObjectId();
  const doc = await DocumentModel.create({
    _id: docId,
    userId: userObjectId,
    originalName: sanitizeDisplayFilename(file.originalname),
    storedName: file.filename,
    filePath: file.filename,
    mimeType: 'application/pdf',
    fileSize: file.size,
    status: 'processing',
    processingStage: 'queued',
    contentHash,
    version: 1,
    versionGroupId: docId,
    isActive: true,
    pageCount: 0,
    chunkCount: 0,
    errorMessage: null,
  });

  trackBackgroundTask(docId.toString(), processNewDocument(docId.toString()));

  return toSafeDocument(doc);
}

export async function replaceDocumentVersion(params: {
  userId: string;
  documentId: string;
  file: Express.Multer.File;
}): Promise<{ activeDocument: SafeDocumentDTO; replacementVersion: number }> {
  const { userId, documentId, file } = params;
  const userObjectId = new mongoose.Types.ObjectId(userId);

  const currentDoc = await DocumentModel.findOne({
    _id: documentId,
    userId: userObjectId,
    isActive: true,
  });

  if (!currentDoc) {
    await safeDeleteStoredFile(file.filename).catch(() => undefined);
    throw new AppError(404, 'Document not found.', 'DOCUMENT_NOT_FOUND');
  }

  if (currentDoc.status === 'processing' || currentDoc.status === 'uploading') {
    await safeDeleteStoredFile(file.filename).catch(() => undefined);
    throw new AppError(
      409,
      'Cannot replace a document while it is currently processing.',
      'DOCUMENT_PROCESSING_IN_PROGRESS',
    );
  }

  try {
    await validatePdfMagicBytes(file.path);
  } catch (error) {
    await safeDeleteStoredFile(file.filename).catch(() => undefined);
    throw error;
  }

  const newContentHash = await computeSha256(file.path);
  if (newContentHash === currentDoc.contentHash) {
    await safeDeleteStoredFile(file.filename).catch(() => undefined);
    throw new AppError(
      409,
      'The uploaded file is identical to the current active version.',
      'DUPLICATE_DOCUMENT_VERSION',
    );
  }

  const otherDuplicate = await DocumentModel.findOne({
    userId: userObjectId,
    contentHash: newContentHash,
    isActive: true,
    _id: { $ne: currentDoc._id },
  });
  if (otherDuplicate) {
    await safeDeleteStoredFile(file.filename).catch(() => undefined);
    throw new AppError(
      409,
      `This file matches another active document ("${otherDuplicate.originalName}").`,
      'DUPLICATE_DOCUMENT',
    );
  }

  try {
    await persistPdfToGridFs(file.filename, file.path);
  } catch (error) {
    await safeDeleteStoredFile(file.filename).catch(() => undefined);
    throw error;
  }

  const highestVersionDoc = await DocumentModel.findOne({
    userId: userObjectId,
    versionGroupId: currentDoc.versionGroupId,
  })
    .sort({ version: -1 })
    .select('version')
    .lean();

  const nextVersion = (highestVersionDoc?.version ?? currentDoc.version) + 1;

  const stagingDoc = await DocumentModel.create({
    userId: userObjectId,
    originalName: sanitizeDisplayFilename(file.originalname),
    storedName: file.filename,
    filePath: file.filename,
    mimeType: 'application/pdf',
    fileSize: file.size,
    status: 'processing',
    processingStage: 'queued',
    contentHash: newContentHash,
    version: nextVersion,
    versionGroupId: currentDoc.versionGroupId,
    isActive: false,
    previousVersionId: currentDoc._id,
    pageCount: 0,
    chunkCount: 0,
    errorMessage: null,
  });

  currentDoc.lastReplacementAttempt = {
    version: nextVersion,
    status: 'processing',
    attemptedAt: new Date(),
  };
  await currentDoc.save();

  trackBackgroundTask(
    stagingDoc._id.toString(),
    processReplacementDocument(currentDoc._id.toString(), stagingDoc._id.toString()),
  );

  return {
    activeDocument: toSafeDocument(currentDoc),
    replacementVersion: nextVersion,
  };
}

export async function retryFailedDocument(params: {
  userId: string;
  documentId: string;
}): Promise<SafeDocumentDTO> {
  const doc = await DocumentModel.findOne({
    _id: params.documentId,
    userId: new mongoose.Types.ObjectId(params.userId),
    isActive: true,
  });

  if (!doc) {
    throw new AppError(404, 'Document not found.', 'DOCUMENT_NOT_FOUND');
  }

  if (doc.status !== 'failed') {
    throw new AppError(400, 'Only failed documents can be retried.', 'INVALID_DOCUMENT_STATE');
  }

  doc.status = 'processing';
  doc.processingStage = 'queued';
  doc.errorMessage = null;
  await doc.save();

  trackBackgroundTask(doc._id.toString(), processNewDocument(doc._id.toString()));

  return toSafeDocument(doc);
}

export async function listUserDocuments(userId: string): Promise<SafeDocumentDTO[]> {
  const docs = await DocumentModel.find({
    userId: new mongoose.Types.ObjectId(userId),
    isActive: true,
  }).sort({ createdAt: -1 });

  return docs.map(toSafeDocument);
}

export async function getUserDocumentById(
  userId: string,
  documentId: string,
): Promise<SafeDocumentDTO> {
  const doc = await DocumentModel.findOne({
    _id: documentId,
    userId: new mongoose.Types.ObjectId(userId),
    isActive: true,
  });

  if (!doc) {
    throw new AppError(404, 'Document not found.', 'DOCUMENT_NOT_FOUND');
  }

  return toSafeDocument(doc);
}

export async function getUserDocumentFileDetails(
  userId: string,
  documentId: string,
): Promise<{ filePath: string; originalName: string; mimeType: string }> {
  const doc = await DocumentModel.findOne({
    _id: documentId,
    userId: new mongoose.Types.ObjectId(userId),
    isActive: true,
  });

  if (!doc) {
    throw new AppError(404, 'Document not found.', 'DOCUMENT_NOT_FOUND');
  }

  const filePath = await ensureLocalPdf(doc.storedName);
  return {
    filePath,
    originalName: doc.originalName,
    mimeType: doc.mimeType,
  };
}

export async function deleteUserDocument(userId: string, documentId: string): Promise<void> {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const doc = await DocumentModel.findOne({
    _id: documentId,
    userId: userObjectId,
  });

  if (!doc) {
    throw new AppError(404, 'Document not found.', 'DOCUMENT_NOT_FOUND');
  }

  // Wait briefly if this document or its replacement is mid-flight so deletion is clean
  const inFlight = pendingTasks.get(doc._id.toString());
  if (inFlight) {
    await Promise.allSettled([inFlight]);
  }

  const groupDocs = await DocumentModel.find({
    userId: userObjectId,
    versionGroupId: doc.versionGroupId,
  });

  const groupDocIds = groupDocs.map((d) => d._id);

  // Immediately deactivate document records & chunks so retrieval excludes them right away
  await DocumentChunkModel.updateMany(
    { userId: userObjectId, documentId: { $in: groupDocIds } },
    { $set: { isActive: false } },
  );
  await DocumentModel.updateMany(
    { userId: userObjectId, _id: { $in: groupDocIds } },
    { $set: { isActive: false } },
  );

  // Remove chunks/embeddings first so no orphaned embeddings remain
  await DocumentChunkModel.deleteMany({
    userId: userObjectId,
    documentId: { $in: groupDocIds },
  });

  // Delete stored PDF files safely
  await Promise.allSettled(groupDocs.map((d) => safeDeleteStoredFile(d.storedName)));

  // Delete document records
  await DocumentModel.deleteMany({
    userId: userObjectId,
    _id: { $in: groupDocIds },
  });
}

