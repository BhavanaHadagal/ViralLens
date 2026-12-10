import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { DocumentModel } from '../models/Document.js';
import { DocumentChunkModel } from '../models/DocumentChunk.js';
import { AppError } from '../utils/appError.js';
import type { RetrievedContextBlock } from './aiService.js';

export interface VectorSearchParams {
  userId: string;
  queryVector: number[];
  documentIds?: string[];
  limit?: number;
}

export function buildAtlasVectorSearchPipeline(params: VectorSearchParams) {
  const limit = params.limit ?? 6;
  const filter: Record<string, unknown> = {
    userId: new mongoose.Types.ObjectId(params.userId),
    isActive: true,
  };

  if (params.documentIds && params.documentIds.length > 0) {
    filter.documentId = {
      $in: params.documentIds.map((id) => new mongoose.Types.ObjectId(id)),
    };
  }

  return [
    {
      $vectorSearch: {
        index: env.VECTOR_INDEX_NAME,
        path: 'embedding',
        queryVector: params.queryVector,
        numCandidates: Math.max(limit * 15, 60),
        limit,
        filter,
      },
    },
    {
      $project: {
        _id: 1,
        userId: 1,
        documentId: 1,
        content: 1,
        pageNumber: 1,
        chunkIndex: 1,
        metadata: 1,
        score: { $meta: 'vectorSearchScore' },
      },
    },
  ];
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

interface RawSearchHit {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  documentId: mongoose.Types.ObjectId;
  content: string;
  pageNumber: number;
  chunkIndex: number;
  metadata: {
    documentName: string;
    version: number;
  };
  score: number;
}

export async function searchRelevantDocumentChunks(
  params: VectorSearchParams,
): Promise<RetrievedContextBlock[]> {
  const limit = params.limit ?? 6;
  const pipeline = buildAtlasVectorSearchPipeline({ ...params, limit });

  let rawHits: RawSearchHit[] = [];

  try {
    rawHits = (await DocumentChunkModel.aggregate(pipeline)) as RawSearchHit[];
  } catch (error) {
    const errMsg = (error as Error)?.message || '';
    const errCode = (error as { code?: number })?.code;
    const isMissingAtlasStage =
      errCode === 40324 ||
      errMsg.includes('$vectorSearch') ||
      errMsg.includes('Search index') ||
      errMsg.includes('Unrecognized pipeline stage');

    // In automated Vitest runs against mongodb-memory-server (no Atlas mongot daemon),
    // execute the exact same userId/isActive/documentId pre-filter + cosine scoring locally.
    if (env.NODE_ENV === 'test' && isMissingAtlasStage) {
      const queryFilter: Record<string, unknown> = {
        userId: new mongoose.Types.ObjectId(params.userId),
        isActive: true,
      };
      if (params.documentIds && params.documentIds.length > 0) {
        queryFilter.documentId = {
          $in: params.documentIds.map((id) => new mongoose.Types.ObjectId(id)),
        };
      }

      const candidates = await DocumentChunkModel.find(queryFilter).lean();
      rawHits = candidates
        .map((chunk) => ({
          _id: chunk._id as mongoose.Types.ObjectId,
          userId: chunk.userId,
          documentId: chunk.documentId,
          content: chunk.content,
          pageNumber: chunk.pageNumber,
          chunkIndex: chunk.chunkIndex,
          metadata: {
            documentName: chunk.metadata.documentName,
            version: chunk.metadata.version,
          },
          score: cosineSimilarity(params.queryVector, chunk.embedding),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    } else if (isMissingAtlasStage) {
      throw new AppError(
        503,
        `MongoDB Atlas Vector Search index "${env.VECTOR_INDEX_NAME}" is unavailable. Ensure you are connected to MongoDB Atlas and have created the vector search index.`,
        'VECTOR_SEARCH_UNAVAILABLE',
      );
    } else {
      throw error;
    }
  }

  if (rawHits.length === 0) return [];

  // Defense-in-depth: confirm retrieved chunks strictly belong to user's active ready documents
  const uniqueDocIds = Array.from(new Set(rawHits.map((h) => h.documentId.toString())));
  const activeDocs = await DocumentModel.find({
    _id: { $in: uniqueDocIds.map((id) => new mongoose.Types.ObjectId(id)) },
    userId: new mongoose.Types.ObjectId(params.userId),
    isActive: true,
    status: 'ready',
  })
    .select('_id originalName version')
    .lean();

  const activeDocMap = new Map(activeDocs.map((d) => [d._id.toString(), d]));

  return rawHits
    .filter((hit) => {
      if (hit.userId.toString() !== params.userId) return false;
      const doc = activeDocMap.get(hit.documentId.toString());
      return Boolean(doc) && hit.score >= env.MIN_VECTOR_SCORE;
    })
    .map((hit) => {
      const doc = activeDocMap.get(hit.documentId.toString())!;
      return {
        documentId: doc._id.toString(),
        documentName: doc.originalName,
        pageNumber: hit.pageNumber,
        chunkIndex: hit.chunkIndex,
        version: doc.version,
        content: hit.content,
        score: hit.score,
      };
    });
}

