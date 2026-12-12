'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Loader2 } from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';

interface PdfViewerProps {
  src: string;
  title: string;
  fileName: string;
  pageNumber?: number;
}

function fileUrl(src: string): string {
  return src.split('#')[0] ?? src;
}

export function PdfViewer({ src, title, fileName, pageNumber = 1 }: PdfViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRefs = useRef<Array<HTMLCanvasElement | null>>([]);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(pageNumber);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const pdfUrl = fileUrl(src);

  useEffect(() => {
    setCurrentPage(Math.max(pageNumber, 1));
  }, [pageNumber]);

  useEffect(() => {
    let cancelled = false;
    let destroyDoc: PDFDocumentProxy | null = null;

    async function load() {
      setLoading(true);
      setError(null);
      setPdf(null);
      setPageCount(0);

      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

      const bytes = await fetch(pdfUrl).then((response) => {
        if (!response.ok) {
          throw new Error('Unable to read the PDF file.');
        }
        return response.arrayBuffer();
      });
      const task = pdfjs.getDocument({ data: new Uint8Array(bytes) });
      const doc = await task.promise;
      if (cancelled) {
        void doc.destroy();
        return;
      }
      destroyDoc = doc;
      setPdf(doc);
      setPageCount(doc.numPages);
      setCurrentPage((page) => Math.min(Math.max(page, 1), doc.numPages));
    }

    load()
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to render this PDF.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (destroyDoc) void destroyDoc.destroy();
    };
  }, [pdfUrl]);

  useLayoutEffect(() => {
    if (loading || !pdf || pageCount === 0) return;

    let cancelled = false;
    const documentProxy = pdf;
    const containerWidth = containerRef.current?.clientWidth ?? 640;

    async function renderPages() {
      for (let index = 1; index <= pageCount; index += 1) {
        const page = await documentProxy.getPage(index);
        if (cancelled) return;
        const canvas = canvasRefs.current[index - 1];
        if (!canvas) continue;

        const base = page.getViewport({ scale: 1 });
        const scale = Math.max((containerWidth - 24) / base.width, 0.5);
        const viewport = page.getViewport({ scale });
        const outputScale = window.devicePixelRatio || 1;
        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        await page.render({ canvas, viewport }).promise;
      }
    }

    void renderPages();
    return () => {
      cancelled = true;
    };
  }, [pdf, pageCount, loading]);

  useEffect(() => {
    canvasRefs.current[currentPage - 1]?.scrollIntoView({ block: 'start' });
  }, [currentPage, pageCount]);

  const goToPage = (next: number) => {
    if (next < 1 || next > pageCount) return;
    setCurrentPage(next);
  };

  return (
    <div className="flex h-full w-full flex-col bg-zinc-950" aria-label={title}>
      <div className="flex items-center justify-between gap-2 border-b border-zinc-800 bg-[#111115] px-3 py-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => goToPage(currentPage - 1)}
            disabled={currentPage <= 1}
            className="rounded-lg p-1.5 text-zinc-300 hover:bg-zinc-800 disabled:opacity-40"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-20 text-center text-xs text-zinc-400">
            {pageCount ? `${currentPage} / ${pageCount}` : '—'}
          </span>
          <button
            type="button"
            onClick={() => goToPage(currentPage + 1)}
            disabled={currentPage >= pageCount}
            className="rounded-lg p-1.5 text-zinc-300 hover:bg-zinc-800 disabled:opacity-40"
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <a
          href={pdfUrl}
          download={fileName}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
        >
          <Download className="h-3.5 w-3.5" />
          Download
        </a>
      </div>

      <div ref={containerRef} className="relative min-h-0 flex-1 overflow-auto px-3 py-3">
        {loading && (
          <div className="flex h-full items-center justify-center gap-2 text-sm text-zinc-400">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
            Rendering PDF...
          </div>
        )}
        {error && (
          <div className="flex h-full items-center justify-center p-6 text-center text-sm text-rose-400">
            {error}
          </div>
        )}
        <div className={`mx-auto flex w-full max-w-3xl flex-col items-center gap-3 ${loading || error ? 'hidden' : ''}`}>
          {Array.from({ length: pageCount }, (_, index) => (
            <canvas
              key={`${pdfUrl}-${index}`}
              ref={(node) => {
                canvasRefs.current[index] = node;
              }}
              className="w-full rounded-md bg-white shadow-sm"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default PdfViewer;
