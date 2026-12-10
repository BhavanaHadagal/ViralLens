'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, FileText, Loader2, X } from 'lucide-react';
import { documentService, extractErrorMessage } from '@/services/api';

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
          setError(extractErrorMessage(err, 'Unable to load PDF preview.'));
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="flex h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="h-5 w-5 text-indigo-600 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 truncate">{documentName}</h3>
              <p className="text-xs text-slate-500">Previewing Page {pageNumber}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {pagedUrl && (
              <a
                href={pagedUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open in Tab
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close preview"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-slate-100 relative">
          {loading && (
            <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-600">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
              Loading PDF preview...
            </div>
          )}

          {error && (
            <div className="flex h-full items-center justify-center p-6 text-center text-sm text-rose-700">
              {error}
            </div>
          )}

          {pagedUrl && !loading && !error && (
            <iframe
              key={pagedUrl}
              src={pagedUrl}
              title={documentName}
              className="h-full w-full border-0"
            />
          )}
        </div>
      </div>
    </div>
  );
}

