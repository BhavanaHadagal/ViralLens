import { env } from '../config/env.js';
import type { ExtractedPage } from './pdfService.js';

export interface ChunkingOptions {
  chunkSize?: number;
  chunkOverlap?: number;
}

export interface DocumentChunkDraft {
  content: string;
  pageNumber: number;
  chunkIndex: number;
  hasTable: boolean;
  charCount: number;
}

function splitLongText(text: string, maxLen: number, overlap: number): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxLen) return [cleaned];

  const chunks: string[] = [];
  let start = 0;

  while (start < cleaned.length) {
    let end = Math.min(start + maxLen, cleaned.length);

    if (end < cleaned.length) {
      const windowSlice = cleaned.slice(start, end);
      const minCut = Math.floor(maxLen * 0.45);

      const paragraphBreak = windowSlice.lastIndexOf('\n\n');
      const lineBreak = windowSlice.lastIndexOf('\n');
      const sentenceBreak = Math.max(
        windowSlice.lastIndexOf('. '),
        windowSlice.lastIndexOf('? '),
        windowSlice.lastIndexOf('! '),
      );
      const spaceBreak = windowSlice.lastIndexOf(' ');

      if (paragraphBreak >= minCut) {
        end = start + paragraphBreak;
      } else if (lineBreak >= minCut) {
        end = start + lineBreak;
      } else if (sentenceBreak >= minCut) {
        end = start + sentenceBreak + 1;
      } else if (spaceBreak >= minCut) {
        end = start + spaceBreak;
      }
    }

    const piece = cleaned.slice(start, end).trim();
    if (piece.length > 0) {
      chunks.push(piece);
    }

    if (end >= cleaned.length) {
      break;
    }

    const nextStart = Math.max(start + 1, end - overlap);
    start = nextStart;
  }

  return chunks;
}

export function chunkExtractedPages(
  pages: ExtractedPage[],
  options: ChunkingOptions = {},
): DocumentChunkDraft[] {
  const chunkSize = options.chunkSize ?? env.CHUNK_SIZE;
  const chunkOverlap = options.chunkOverlap ?? env.CHUNK_OVERLAP;

  if (chunkOverlap >= chunkSize) {
    throw new Error('chunkOverlap must be strictly less than chunkSize');
  }

  const drafts: DocumentChunkDraft[] = [];
  let chunkIndex = 0;

  for (const page of pages) {
    const pageText = page.text.trim();
    if (!pageText) continue;

    const pieces = splitLongText(pageText, chunkSize, chunkOverlap);
    for (const piece of pieces) {
      const containsMarkdownTable = /\|.*\|.*\n\|[\s-|]+\|/.test(piece) || (page.hasTable && piece.includes('|'));
      drafts.push({
        content: piece,
        pageNumber: page.pageNumber,
        chunkIndex,
        hasTable: containsMarkdownTable,
        charCount: piece.length,
      });
      chunkIndex++;
    }
  }

  return drafts;
}

