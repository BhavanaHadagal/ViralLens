import { Router } from 'express';
import {
  getChatById,
  getChatHistory,
  postChatMessage,
  removeChatById,
} from '../controllers/chatController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { chatRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateBody, validateParams } from '../middleware/validateMiddleware.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { askChatSchema, chatIdParamsSchema } from '../validators/chatValidator.js';

const chatRoutes = Router();

chatRoutes.use(requireAuth);

chatRoutes.post('/', chatRateLimiter, validateBody(askChatSchema), asyncHandler(postChatMessage));
chatRoutes.get('/history', asyncHandler(getChatHistory));
chatRoutes.get('/:id', validateParams(chatIdParamsSchema), asyncHandler(getChatById));
chatRoutes.delete('/:id', validateParams(chatIdParamsSchema), asyncHandler(removeChatById));

export default chatRoutes;

