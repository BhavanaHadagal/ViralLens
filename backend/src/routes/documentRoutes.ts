import { Router } from 'express';
import {
  getDocument,
  listDocuments,
  removeDocument,
  replaceDocument,
  retryDocument,
  streamDocumentFile,
  uploadDocument,
} from '../controllers/documentController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { uploadRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { pdfUploadMiddleware } from '../middleware/uploadMiddleware.js';
import { validateParams } from '../middleware/validateMiddleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { documentIdParamsSchema } from '../validators/documentValidator.js';

const documentRoutes = Router();

documentRoutes.use(requireAuth);

documentRoutes.post('/upload', uploadRateLimiter, pdfUploadMiddleware, asyncHandler(uploadDocument));
documentRoutes.get('/', asyncHandler(listDocuments));
documentRoutes.get('/:id', validateParams(documentIdParamsSchema), asyncHandler(getDocument));
documentRoutes.get('/:id/file', validateParams(documentIdParamsSchema), asyncHandler(streamDocumentFile));
documentRoutes.post(
  '/:id/replace',
  uploadRateLimiter,
  validateParams(documentIdParamsSchema),
  pdfUploadMiddleware,
  asyncHandler(replaceDocument),
);
documentRoutes.post('/:id/retry', validateParams(documentIdParamsSchema), asyncHandler(retryDocument));
documentRoutes.delete('/:id', validateParams(documentIdParamsSchema), asyncHandler(removeDocument));

export default documentRoutes;

