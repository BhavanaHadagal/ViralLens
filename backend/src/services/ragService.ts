import {
  NO_CONTEXT_FALLBACK_MESSAGE,
  getAIProvider,
  type ConversationTurn,
  type RetrievedContextBlock,
} from './aiService.js';
import { searchRelevantDocumentChunks } from './vectorSearchService.js';

export interface RagCitationDTO {
  documentId: string;
  documentName: string;
  pageNumber: number;
  chunkIndex: number;
  excerpt: string;
  score: number;
  version: number;
}

export interface RagResult {
  answer: string;
  citations: RagCitationDTO[];
  insufficientContext: boolean;
}

function buildExcerpt(text: string, maxLength = 360): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 3).trim()}...`;
}

function mapBlocksToCitations(blocks: RetrievedContextBlock[]): RagCitationDTO[] {
  return blocks.map((block) => ({
    documentId: block.documentId,
    documentName: block.documentName,
    pageNumber: block.pageNumber,
    chunkIndex: block.chunkIndex,
    excerpt: buildExcerpt(block.content),
    score: Number(block.score.toFixed(4)),
    version: block.version,
  }));
}

export async function runRagPipeline(params: {
  userId: string;
  question: string;
  documentIds?: string[];
  conversationHistory?: ConversationTurn[];
}): Promise<RagResult> {
  const ai = getAIProvider();

  // Step 1 & 2: Embed user question with query task type
  const queryVector = await ai.embedQuery(params.question);

  // Step 3: Semantic retrieval filtered strictly by userId, isActive=true, and optional documentIds
  const contextBlocks = await searchRelevantDocumentChunks({
    userId: params.userId,
    queryVector,
    documentIds: params.documentIds,
    limit: 6,
  });

  // Guardrail: Do not ask the LLM to invent answers when retrieval yields insufficient relevant context
  if (contextBlocks.length === 0) {
    return {
      answer: NO_CONTEXT_FALLBACK_MESSAGE,
      citations: [],
      insufficientContext: true,
    };
  }

  // Step 4 & 5: Construct bounded context & generate grounded answer with strict system prompt
  const answer = await ai.generateGroundedAnswer({
    question: params.question,
    contextBlocks,
    conversationHistory: params.conversationHistory,
  });

  // Step 6: Return answer with structured source citations & relevance scores
  return {
    answer,
    citations: mapBlocksToCitations(contextBlocks),
    insufficientContext: false,
  };
}

