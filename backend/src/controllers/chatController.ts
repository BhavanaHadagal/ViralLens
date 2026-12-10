import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import {
  askDocumentQuestion,
  deleteUserChat,
  getUserChatById,
  listUserChats,
} from '../services/chatService.js';
import { AppError } from '../utils/appError.js';
import type { AskChatInput } from '../validators/chatValidator.js';

export async function postChatMessage(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.', 'UNAUTHORIZED');
  }

  const body = req.body as AskChatInput;
  const result = await askDocumentQuestion({
    userId: req.user.userId,
    question: body.question,
    chatId: body.chatId,
    documentIds: body.documentIds,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function getChatHistory(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.', 'UNAUTHORIZED');
  }

  const chats = await listUserChats(req.user.userId);
  res.status(200).json({
    success: true,
    data: { chats },
  });
}

export async function getChatById(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.', 'UNAUTHORIZED');
  }

  const chat = await getUserChatById(req.user.userId, req.params.id);
  res.status(200).json({
    success: true,
    data: { chat },
  });
}

export async function removeChatById(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError(401, 'Authentication required.', 'UNAUTHORIZED');
  }

  await deleteUserChat(req.user.userId, req.params.id);
  res.status(200).json({
    success: true,
    data: { message: 'Chat conversation deleted.' },
  });
}

