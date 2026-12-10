import fs from 'node:fs/promises';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { AppError } from '../utils/appError.js';

export interface ExtractedPage {
  pageNumber: number;
  text: string;
  hasTable: boolean;
  isLikelyScanned: boolean;
}

export interface PdfExtractionResult {
  pageCount: number;
  pages: ExtractedPage[];
  scannedPages: number[];
  totalCharacters: number;
}

interface PositionedTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface ReconstructedLine {
  y: number;
  height: number;
  cells: string[];
  isMultiColumn: boolean;
  plainText: string;
}

const IMAGE_OP_CODES = new Set<number>([
  pdfjsLib.OPS.paintImageXObject,
  pdfjsLib.OPS.paintInlineImageXObject,
  pdfjsLib.OPS.paintImageMaskXObject,
  pdfjsLib.OPS.paintImageXObjectRepeat,
  pdfjsLib.OPS.paintImageMaskXObjectRepeat,
]);

function groupTextItemsIntoLines(items: PositionedTextItem[]): ReconstructedLine[] {
  if (items.length === 0) return [];

  // Sort top-to-bottom (higher Y first in PDF coordinates), then left-to-right
  const sorted = [...items].sort((a, b) => {
    if (Math.abs(b.y - a.y) > 3.5) {
      return b.y - a.y;
    }
    return a.x - b.x;
  });

  const rawRows: PositionedTextItem[][] = [];
  for (const item of sorted) {
    const lastRow = rawRows[rawRows.length - 1];
    if (!lastRow) {
      rawRows.push([item]);
      continue;
    }
    const rowY = lastRow[0].y;
    if (Math.abs(item.y - rowY) <= 3.5) {
      lastRow.push(item);
    } else {
      rawRows.push([item]);
    }
  }

  return rawRows.map((row) => {
    row.sort((a, b) => a.x - b.x);
    const cells: string[] = [];
    let currentCell = '';
    let prevRightEdge: number | null = null;
    let maxHeight = 10;

    for (const item of row) {
      const text = item.str;
      if (!text) continue;
      maxHeight = Math.max(maxHeight, item.height || 10);

      if (prevRightEdge === null) {
        currentCell = text;
      } else {
        const gap = item.x - prevRightEdge;
        if (gap > 14) {
          // Wide horizontal gap indicates a separate table column
          if (currentCell.trim()) {
            cells.push(currentCell.trim());
          }
          currentCell = text;
        } else if (gap > 1.8 && !currentCell.endsWith(' ') && !text.startsWith(' ')) {
          currentCell += ` ${text}`;
        } else {
          currentCell += text;
        }
      }

      const estimatedWidth = item.width > 0 ? item.width : text.length * 4.5;
      prevRightEdge = item.x + estimatedWidth;
    }

    if (currentCell.trim()) {
      cells.push(currentCell.trim());
    }

    const avgY = row.reduce((sum, item) => sum + item.y, 0) / row.length;
    const isMultiColumn = cells.length >= 2;
    const plainText = cells.join(' ');

    return {
      y: avgY,
      height: maxHeight,
      cells,
      isMultiColumn,
      plainText,
    };
  });
}

function formatLinesWithTables(lines: ReconstructedLine[]): { text: string; hasTable: boolean } {
  if (lines.length === 0) {
    return { text: '', hasTable: false };
  }

  // Mark runs of >= 2 consecutive multi-column lines as a structured Markdown table
  const outputLines: string[] = [];
  let hasTable = false;
  let i = 0;

  while (i < lines.length) {
    if (lines[i].isMultiColumn) {
      let j = i;
      while (j < lines.length && lines[j].isMultiColumn) {
        j++;
      }
      const runLength = j - i;
      if (runLength >= 2) {
        hasTable = true;
        if (outputLines.length > 0 && outputLines[outputLines.length - 1] !== '') {
          outputLines.push('');
        }
        const headerRow = lines[i].cells;
        const maxCols = Math.max(...lines.slice(i, j).map((l) => l.cells.length));
        const padCells = (cells: string[]) => {
          const padded = [...cells];
          while (padded.length < maxCols) padded.push('');
          return `| ${padded.map((c) => c.replace(/\|/g, '\\|')).join(' | ')} |`;
        };

        outputLines.push(padCells(headerRow));
        outputLines.push(`| ${Array.from({ length: maxCols }, () => '---').join(' | ')} |`);
        for (let k = i + 1; k < j; k++) {
          outputLines.push(padCells(lines[k].cells));
        }
        outputLines.push('');
        i = j;
        continue;
      }
    }

    const current = lines[i];
    if (i > 0) {
      const prev = lines[i - 1];
      const verticalGap = prev.y - current.y;
      if (verticalGap > current.height * 1.65 && outputLines[outputLines.length - 1] !== '') {
        outputLines.push('');
      }
    }
    if (current.plainText.trim()) {
      outputLines.push(current.plainText.trim());
    }
    i++;
  }

  const normalized = outputLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { text: normalized, hasTable };
}

export async function extractPdfPages(filePath: string): Promise<PdfExtractionResult> {
  const fileBuffer = await fs.readFile(filePath);
  if (fileBuffer.length === 0) {
    throw new AppError(422, 'The uploaded PDF file is empty (0 bytes).', 'EMPTY_PDF');
  }

  const data = new Uint8Array(fileBuffer);
  const loadingTask = pdfjsLib.getDocument({
    data,
    useSystemFonts: true,
    disableFontFace: true,
    verbosity: 0,
  });

  let pdfDocument: pdfjsLib.PDFDocumentProxy | null = null;

  try {
    pdfDocument = await loadingTask.promise;
  } catch (error) {
    const errName = (error as { name?: string })?.name || '';
    const errMsg = (error as Error)?.message || '';
    if (errName === 'PasswordException' || errMsg.toLowerCase().includes('password')) {
      throw new AppError(
        422,
        'Encrypted or password-protected PDFs are not supported. Please upload an unlocked PDF.',
        'ENCRYPTED_PDF',
      );
    }
    throw new AppError(
      422,
      'Failed to parse PDF document. The file may be corrupted or malformed.',
      'CORRUPTED_PDF',
    );
  }

  try {
    const pageCount = pdfDocument.numPages;
    if (pageCount === 0) {
      throw new AppError(422, 'The uploaded PDF contains zero pages.', 'EMPTY_PDF');
    }

    const pages: ExtractedPage[] = [];
    const scannedPages: number[] = [];
    let totalCharacters = 0;

    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
      const page = await pdfDocument.getPage(pageNumber);
      const textContent = await page.getTextContent();

      const positionedItems: PositionedTextItem[] = [];
      for (const item of textContent.items) {
        if ('str' in item && typeof item.str === 'string' && item.str.trim().length > 0) {
          positionedItems.push({
            str: item.str,
            x: item.transform?.[4] ?? 0,
            y: item.transform?.[5] ?? 0,
            width: item.width ?? 0,
            height: item.height ?? 10,
          });
        }
      }

      const lines = groupTextItemsIntoLines(positionedItems);
      const { text, hasTable } = formatLinesWithTables(lines);
      const nonWhitespaceCount = text.replace(/\s+/g, '').length;

      let hasImages = false;
      if (nonWhitespaceCount < 20) {
        try {
          const opList = await page.getOperatorList();
          hasImages = opList.fnArray.some((fn) => IMAGE_OP_CODES.has(fn));
        } catch {
          hasImages = false;
        }
      }

      const isLikelyScanned = nonWhitespaceCount < 20 && hasImages;
      if (isLikelyScanned) {
        scannedPages.push(pageNumber);
      }

      totalCharacters += nonWhitespaceCount;
      if (nonWhitespaceCount > 0) {
        pages.push({
          pageNumber,
          text,
          hasTable,
          isLikelyScanned,
        });
      }

      page.cleanup();
    }

    if (totalCharacters === 0) {
      if (scannedPages.length > 0) {
        throw new AppError(
          422,
          `Scanned or image-only PDF detected (no selectable text on pages: ${scannedPages.join(', ')}). Built-in OCR is not enabled in this deployment; please run OCR on this PDF and upload the searchable file.`,
          'SCANNED_PDF_NO_TEXT',
        );
      }
      throw new AppError(
        422,
        'The uploaded PDF contains no extractable text content.',
        'EMPTY_PDF',
      );
    }

    return {
      pageCount,
      pages,
      scannedPages,
      totalCharacters,
    };
  } finally {
    await pdfDocument.destroy();
  }
}

