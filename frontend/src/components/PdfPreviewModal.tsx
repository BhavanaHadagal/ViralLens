'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { FileText, Loader2, X } from 'lucide-react';
import { documentService, extractErrorMessage } from '@/services/api';

const PdfViewer = dynamic(() => import('./PdfViewer'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center gap-2 text-sm text-zinc-400">
      <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
      Opening document...
    </div>
  ),
});

interface PdfPreviewModalProps {
  documentId: string | null;
  documentName: string;
  pageNumber?: number;
  onClose: () => void;
}

export function PdfPreviewModal({
  documentId,
  documentName,
  pageNumber = 1,
  onClose,
}: PdfPreviewModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!documentId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [documentId, onClose]);

  useEffect(() => {
    if (!documentId) return;

    let active = true;
    let createdUrl: string | null = null;
    setLoading(true);
    setError(null);
    setBlobUrl(null);

    documentService
      .fetchPdfBlobUrl(documentId)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setBlobUrl(url);
      })
      .catch((err) => {
        if (active) {
          setError(extractErrorMessage(err, 'Unable to open this document right now.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [documentId]);

  if (!documentId) return null;

  const pagedUrl = blobUrl ? `${blobUrl}#page=${pageNumber}` : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${documentName}`}
    >
      <div className="flex h-[86vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200 dark:bg-[#111115] dark:border-zinc-800">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="h-5 w-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
                {documentName}
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">Page {pageNumber}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {pagedUrl && (
              <a
                href={pagedUrl}
                target="_blank"
                rel="noreferrer"
                className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Open in new tab
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              aria-label="Close preview"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-slate-100 dark:bg-zinc-950 relative">
          {loading && (
            <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-600 dark:text-zinc-400">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-600 dark:text-indigo-400" />
              Opening document...
            </div>
          )}

          {error && (
            <div className="flex h-full items-center justify-center p-6 text-center text-sm text-rose-700 dark:text-rose-400">
              {error}
            </div>
          )}

          {blobUrl && !loading && !error && (
            <PdfViewer
              key={blobUrl}
              src={blobUrl}
              title={documentName}
              fileName={documentName}
              pageNumber={pageNumber}
            />
          )}
        </div>
      </div>
    </div>
  );
}
