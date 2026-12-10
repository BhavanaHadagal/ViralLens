export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  updatedAt: string;
}

export type DocumentStatus = 'uploading' | 'processing' | 'ready' | 'failed';

export interface ReplacementAttempt {
  version: number;
  status: 'processing' | 'failed';
  errorMessage?: string;
  attemptedAt: string;
}

export interface DocumentItem {
  id: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  status: DocumentStatus;
  processingStage?: string;
  contentHash: string;
  version: number;
  versionGroupId: string;
  isActive: boolean;
  pageCount: number;
  chunkCount: number;
  errorMessage: string | null;
  lastReplacementAttempt: ReplacementAttempt | null;
  createdAt: string;
  updatedAt: string;
}

export interface Citation {
  documentId: string;
  documentName: string;
  pageNumber: number;
  chunkIndex: number;
  excerpt: string;
  score: number;
  version: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  citations: Citation[];
  insufficientContext?: boolean;
  createdAt: string;
}

export interface ChatSummary {
  id: string;
  title: string;
  selectedDocumentIds: string[];
  messageCount: number;
  lastMessagePreview: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatDetail {
  id: string;
  title: string;
  selectedDocumentIds: string[];
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface AskChatResponse {
  chatId: string;
  title: string;
  answer: string;
  citations: Citation[];
  insufficientContext: boolean;
  chat: ChatDetail;
}

