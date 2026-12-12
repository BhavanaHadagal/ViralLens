'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Loader2 } from 'lucide-react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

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
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfRef = useRef<PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(Math.max(pageNumber, 1));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const pdfUrl = fileUrl(src);

  useEffect(() => {
    const next = Math.max(1, Math.floor(pageNumber) || 1);
    setCurrentPage((page) => (page === next ? page : next));
  }, [pageNumber]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      setPageCount(0);
      renderTaskRef.current?.cancel();
      renderTaskRef.current = null;
      if (pdfRef.current) {
        void pdfRef.current.destroy();
        pdfRef.current = null;
      }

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
      pdfRef.current = doc;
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
      renderTaskRef.current?.cancel();
      renderTaskRef.current = null;
      if (pdfRef.current) {
        void pdfRef.current.destroy();
        pdfRef.current = null;
      }
    };
  }, [pdfUrl]);

  useEffect(() => {
    const frame = frameRef.current;
    if (loading || error || !pdfRef.current || !canvasRef.current || !frame || pageCount === 0) {
      return;
    }

    const pageToDraw = Math.min(Math.max(currentPage, 1), pageCount);
    let cancelled = false;
    let lastSize = 0;

    async function drawPage() {
      const doc = pdfRef.current;
      const canvas = canvasRef.current;
      if (!doc || !canvas || !frame || cancelled) return;

      const width = frame.clientWidth;
      if (width < 40) return;
      if (Math.abs(width - lastSize) < 2 && lastSize !== 0 && renderTaskRef.current) {
        return;
      }
      lastSize = width;

      renderTaskRef.current?.cancel();
      const page = await doc.getPage(pageToDraw);
      if (cancelled) return;

      const base = page.getViewport({ scale: 1 });
      const scale = (width - 16) / base.width;
      const viewport = page.getViewport({ scale: Math.max(scale, 0.25) });
      const outputScale = window.devicePixelRatio || 1;
      const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

      canvas.width = Math.floor(viewport.width * outputScale);
      canvas.height = Math.floor(viewport.height * outputScale);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      const context = canvas.getContext('2d');
      if (!context) return;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);

      const task = page.render({
        canvas,
        viewport,
        transform,
        background: '#ffffff',
        intent: 'display',
      });
      renderTaskRef.current = task;
      try {
        await task.promise;
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (name !== 'RenderingCancelledException') {
          throw err;
        }
      }
    }

    void drawPage();
    const observer = new ResizeObserver(() => {
      void drawPage();
    });
    observer.observe(frame);

    return () => {
      cancelled = true;
      observer.disconnect();
      renderTaskRef.current?.cancel();
      renderTaskRef.current = null;
    };
  }, [currentPage, pageCount, loading, error]);

  const downloadPdf = () => {
    const link = document.createElement('a');
    link.href = pdfUrl;
    link.download = fileName;
    link.rel = 'noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-zinc-100 dark:bg-zinc-950" aria-label={title}>
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-[#111115]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
            disabled={currentPage <= 1}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-zinc-800"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-20 text-center text-xs text-slate-500 dark:text-zinc-400">
            {pageCount ? `${currentPage} / ${pageCount}` : '—'}
          </span>
          <button
            type="button"
            onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
            disabled={currentPage >= pageCount}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-zinc-800"
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={downloadPdf}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          <Download className="h-3.5 w-3.5" />
          Download
        </button>
      </div>

      <div ref={frameRef} className="relative min-h-0 flex-1 overflow-auto p-2">
        {loading && (
          <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-500 dark:text-zinc-400">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />
            Opening page {currentPage}...
          </div>
        )}
        {error && (
          <div className="flex h-full items-center justify-center p-6 text-center text-sm text-rose-600 dark:text-rose-400">
            {error}
          </div>
        )}
        <div className={`flex w-full justify-center ${loading || error ? 'hidden' : ''}`}>
          <canvas ref={canvasRef} className="rounded-md bg-white shadow-sm" />
        </div>
      </div>
    </div>
  );
}

export default PdfViewer;
