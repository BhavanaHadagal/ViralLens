import mongoose from 'mongoose';
import { ChatModel, type IChat } from '../models/Chat.js';
import { DocumentModel } from '../models/Document.js';
import { AppError } from '../utils/appError.js';
import { runRagPipeline, type RagCitationDTO } from './ragService.js';

export interface ChatSummaryDTO {
  id: string;
  title: string;
  selectedDocumentIds: string[];
  messageCount: number;
  lastMessagePreview: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ChatMessageDTO {
  role: 'user' | 'assistant';
  content: string;
  citations: Array<{
    documentId: string;
    documentName: string;
    pageNumber: number;
    chunkIndex: number;
    excerpt: string;
    score: number;
    version: number;
  }>;
  insufficientContext?: boolean;
  createdAt: Date;
}

export interface ChatDetailDTO {
  id: string;
  title: string;
  selectedDocumentIds: string[];
  messages: ChatMessageDTO[];
  createdAt: Date;
  updatedAt: Date;
}

function buildChatTitle(question: string): string {
  const cleaned = question.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= 60) return cleaned || 'New Chat';
  return `${cleaned.slice(0, 57).trim()}...`;
}

function toChatDetail(chat: IChat): ChatDetailDTO {
  return {
    id: chat._id.toString(),
    title: chat.title,
    selectedDocumentIds: chat.selectedDocumentIds.map((id) => id.toString()),
    messages: chat.messages.map((m) => ({
      role: m.role,
      content: m.content,
      citations: m.citations.map((c) => ({
        documentId: c.documentId.toString(),
        documentName: c.documentName,
        pageNumber: c.pageNumber,
        chunkIndex: c.chunkIndex,
        excerpt: c.excerpt,
        score: c.score,
        version: c.version,
      })),
      insufficientContext: Boolean(m.insufficientContext),
      createdAt: m.createdAt,
    })),
    createdAt: chat.createdAt,
    updatedAt: chat.updatedAt,
  };
}

export async function askDocumentQuestion(params: {
  userId: string;
  question: string;
  chatId?: string;
  documentIds?: string[];
}): Promise<{
  chatId: string;
  title: string;
  answer: string;
  citations: RagCitationDTO[];
  insufficientContext: boolean;
  chat: ChatDetailDTO;
}> {
  const userObjectId = new mongoose.Types.ObjectId(params.userId);
  const uniqueRequestedIds = params.documentIds
    ? Array.from(new Set(params.documentIds))
    : undefined;

  if (uniqueRequestedIds && uniqueRequestedIds.length > 0) {
    const ownedDocsCount = await DocumentModel.countDocuments({
      _id: { $in: uniqueRequestedIds.map((id) => new mongoose.Types.ObjectId(id)) },
      userId: userObjectId,
      isActive: true,
    });
    if (ownedDocsCount !== uniqueRequestedIds.length) {
      throw new AppError(
        404,
        'One or more selected documents were not found.',
        'DOCUMENT_NOT_FOUND',
      );
    }
  }

  let chat: IChat | null = null;
  if (params.chatId) {
    chat = await ChatModel.findOne({
      _id: params.chatId,
      userId: userObjectId,
    });
    if (!chat) {
      throw new AppError(404, 'Chat conversation not found.', 'CHAT_NOT_FOUND');
    }
  } else {
    chat = new ChatModel({
      userId: userObjectId,
      title: buildChatTitle(params.question),
      selectedDocumentIds: (uniqueRequestedIds ?? []).map(
        (id) => new mongoose.Types.ObjectId(id),
      ),
      messages: [],
    });
  }

  const effectiveDocumentIds =
    uniqueRequestedIds !== undefined
      ? uniqueRequestedIds
      : chat.selectedDocumentIds.map((id) => id.toString());

  if (uniqueRequestedIds !== undefined) {
    chat.selectedDocumentIds = uniqueRequestedIds.map(
      (id) => new mongoose.Types.ObjectId(id),
    );
  }

  const priorTurns = chat.messages.slice(-6).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const ragResult = await runRagPipeline({
    userId: params.userId,
    question: params.question,
    documentIds: effectiveDocumentIds.length > 0 ? effectiveDocumentIds : undefined,
    conversationHistory: priorTurns,
  });

  const now = new Date();
  chat.messages.push({
    role: 'user',
    content: params.question,
    citations: [],
    createdAt: now,
  });

  chat.messages.push({
    role: 'assistant',
    content: ragResult.answer,
    citations: ragResult.citations.map((c) => ({
      documentId: new mongoose.Types.ObjectId(c.documentId),
      documentName: c.documentName,
      pageNumber: c.pageNumber,
      chunkIndex: c.chunkIndex,
      excerpt: c.excerpt,
      score: c.score,
      version: c.version,
    })),
    insufficientContext: ragResult.insufficientContext,
    createdAt: new Date(),
  });

  await chat.save();

  return {
    chatId: chat._id.toString(),
    title: chat.title,
    answer: ragResult.answer,
    citations: ragResult.citations,
    insufficientContext: ragResult.insufficientContext,
    chat: toChatDetail(chat),
  };
}

export async function listUserChats(userId: string): Promise<ChatSummaryDTO[]> {
  const chats = await ChatModel.find({
    userId: new mongoose.Types.ObjectId(userId),
  }).sort({ updatedAt: -1 });

  return chats.map((chat) => {
    const lastMessage = chat.messages[chat.messages.length - 1];
    const preview = lastMessage
      ? lastMessage.content.replace(/\s+/g, ' ').trim().slice(0, 90)
      : '';

    return {
      id: chat._id.toString(),
      title: chat.title,
      selectedDocumentIds: chat.selectedDocumentIds.map((id) => id.toString()),
      messageCount: chat.messages.length,
      lastMessagePreview: preview,
      createdAt: chat.createdAt,
      updatedAt: chat.updatedAt,
    };
  });
}

export async function getUserChatById(userId: string, chatId: string): Promise<ChatDetailDTO> {
  const chat = await ChatModel.findOne({
    _id: chatId,
    userId: new mongoose.Types.ObjectId(userId),
  });

  if (!chat) {
    throw new AppError(404, 'Chat conversation not found.', 'CHAT_NOT_FOUND');
  }

  return toChatDetail(chat);
}

export async function deleteUserChat(userId: string, chatId: string): Promise<void> {
  const deleted = await ChatModel.findOneAndDelete({
    _id: chatId,
    userId: new mongoose.Types.ObjectId(userId),
  });

  if (!deleted) {
    throw new AppError(404, 'Chat conversation not found.', 'CHAT_NOT_FOUND');
  }
}

