'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Loader2,
  MessageSquareText,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppSidebar } from '@/components/AppSidebar';
import { PdfPreviewModal } from '@/components/PdfPreviewModal';
import { PdfUploadZone } from '@/components/PdfUploadZone';
import { ToastBanner, type ToastMessage } from '@/components/ToastBanner';
import { useAuth } from '@/hooks/useAuth';
import { documentService, extractErrorMessage } from '@/services/api';
import type { DocumentItem } from '@/types';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(true);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);
  const [previewTarget, setPreviewTarget] = useState<{ id: string; name: string } | null>(null);

  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [authLoading, user, router]);

  const fetchDocuments = useCallback(async (silent = false) => {
    if (!silent) {
      setLoadingDocs(true);
      setLoadError(null);
    }
    try {
      const docs = await documentService.list();
      setDocuments(docs);
    } catch (err) {
      if (!silent) {
        setLoadError(extractErrorMessage(err, 'Failed to load documents.'));
      }
    } finally {
      if (!silent) setLoadingDocs(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void fetchDocuments();
    }
  }, [user, fetchDocuments]);

  // Poll automatically while any document or replacement version is processing
  useEffect(() => {
    const hasActiveProcessing = documents.some(
      (doc) =>
        doc.status === 'processing' ||
        doc.status === 'uploading' ||
        doc.lastReplacementAttempt?.status === 'processing',
    );

    if (!hasActiveProcessing) return;

    const timer = setInterval(() => {
      void fetchDocuments(true);
    }, 1500);

    return () => clearInterval(timer);
  }, [documents, fetchDocuments]);

  const handleUploaded = (doc: DocumentItem) => {
    setDocuments((prev) => [doc, ...prev]);
    setToast({
      type: 'success',
      text: `"${doc.originalName}" uploaded and queued for indexing.`,
    });
  };

  const triggerReplacePicker = (docId: string) => {
    replaceTargetIdRef.current = docId;
    replaceInputRef.current?.click();
  };

  const handleReplaceFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = replaceTargetIdRef.current;
    e.target.value = '';
    replaceTargetIdRef.current = null;

    if (!file || !targetId) return;

    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setToast({ type: 'error', text: 'Replacement file must be a valid PDF (.pdf).' });
      return;
    }

    setBusyDocId(targetId);
    try {
      const res = await documentService.replace(targetId, file);
      setToast({
        type: 'success',
        text: res.message,
      });
      await fetchDocuments(true);
    } catch (err) {
      setToast({
        type: 'error',
        text: extractErrorMessage(err, 'Failed to start document replacement.'),
      });
    } finally {
      setBusyDocId(null);
    }
  };

  const handleRetry = async (doc: DocumentItem) => {
    setBusyDocId(doc.id);
    try {
      await documentService.retry(doc.id);
      setToast({ type: 'success', text: `Retrying processing for "${doc.originalName}".` });
      await fetchDocuments(true);
    } catch (err) {
      setToast({ type: 'error', text: extractErrorMessage(err, 'Retry failed.') });
    } finally {
      setBusyDocId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setBusyDocId(target.id);
    setDeleteTarget(null);

    try {
      await documentService.remove(target.id);
      setDocuments((prev) => prev.filter((d) => d.id !== target.id));
      setToast({
        type: 'success',
        text: `"${target.originalName}" and all associated embeddings were deleted.`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        text: extractErrorMessage(err, 'Failed to delete document.'),
      });
    } finally {
      setBusyDocId(null);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
      </div>
    );
  }

  const totalCount = documents.length;
  const processingCount = documents.filter(
    (d) => d.status === 'processing' || d.status === 'uploading',
  ).length;
  const readyCount = documents.filter((d) => d.status === 'ready').length;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      <AppSidebar />

      <input
        ref={replaceInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={handleReplaceFileChange}
      />

      <main className="flex-1 min-w-0 p-4 sm:p-8 max-w-6xl mx-auto w-full space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Welcome back, {user.name.split(' ')[0]}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Upload, manage versions, and ask grounded questions across your private PDFs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/chat"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <MessageSquareText className="h-4 w-4 text-indigo-600" />
              Open Chat
            </Link>
            <button
              type="button"
              onClick={() => setShowUpload((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 transition-colors"
            >
              <Plus className="h-4 w-4" />
              {showUpload ? 'Hide Uploader' : 'Upload Document'}
            </button>
          </div>
        </div>

        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

        {/* Stats cards */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Documents
              </span>
              <FileText className="h-4 w-4 text-slate-400" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{totalCount}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Processing
              </span>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{processingCount}</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Ready for Chat
              </span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{readyCount}</p>
          </div>
        </div>

        {/* Upload Zone */}
        {showUpload && <PdfUploadZone onUploaded={handleUploaded} />}

        {/* Documents Table */}
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">Your Documents</h2>
            <button
              type="button"
              onClick={() => void fetchDocuments()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>

          {loadingDocs ? (
            <div className="p-10 flex flex-col items-center justify-center gap-3 text-sm text-slate-500">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
              Loading your documents...
            </div>
          ) : loadError ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-rose-700">{loadError}</p>
              <button
                type="button"
                onClick={() => void fetchDocuments()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Try Again
              </button>
            </div>
          ) : documents.length === 0 ? (
            <div className="p-12 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <FileText className="h-6 w-6" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900">No documents uploaded yet</h3>
              <p className="mt-1 text-xs text-slate-500">
                Upload a PDF above to extract pages, build embeddings, and start asking questions.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {documents.map((doc) => {
                const isBusy = busyDocId === doc.id;
                const isProcessing = doc.status === 'processing' || doc.status === 'uploading';

                return (
                  <div
                    key={doc.id}
                    className="p-4 sm:px-5 flex flex-col gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                          <FileText className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 truncate max-w-xs sm:max-w-md">
                              {doc.originalName}
                            </span>
                            <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                              v{doc.version}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                            <span>{formatBytes(doc.fileSize)}</span>
                            <span>·</span>
                            <span>{formatDate(doc.createdAt)}</span>
                            {doc.status === 'ready' && (
                              <>
                                <span>·</span>
                                <span>
                                  {doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'} ·{' '}
                                  {doc.chunkCount} chunks
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 justify-between md:justify-end">
                        {/* Status Pill */}
                        {isProcessing && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs font-medium text-amber-800">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Processing ({doc.processingStage || 'queued'})
                          </span>
                        )}
                        {doc.status === 'ready' && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-medium text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            Ready
                          </span>
                        )}
                        {doc.status === 'failed' && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-800">
                            <AlertTriangle className="h-3 w-3" />
                            Failed
                          </span>
                        )}

                        {/* Actions */}
                        <div className="flex items-center gap-1.5">
                          {doc.status === 'ready' && (
                            <Link
                              href={`/chat?doc=${doc.id}`}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors"
                            >
                              <MessageSquareText className="h-3.5 w-3.5" />
                              Chat
                            </Link>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              setPreviewTarget({ id: doc.id, name: doc.originalName })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                            title="Preview PDF"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>

                          {!isProcessing && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => triggerReplacePicker(doc.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors"
                              title="Upload newer version"
                            >
                              <Upload className="h-3.5 w-3.5" />
                              Replace
                            </button>
                          )}

                          {doc.status === 'failed' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleRetry(doc)}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50 transition-colors"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Retry
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setDeleteTarget(doc)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 hover:border-rose-200 disabled:opacity-50 transition-colors"
                            title="Delete document"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Failure details or atomic replacement notice */}
                    {doc.status === 'failed' && doc.errorMessage && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2 text-xs text-rose-800">
                        <strong>Processing error:</strong> {doc.errorMessage}
                      </div>
                    )}

                    {doc.lastReplacementAttempt?.status === 'processing' && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-800 flex items-center gap-2">
                        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                        <span>
                          Version {doc.lastReplacementAttempt.version} is processing. Version{' '}
                          {doc.version} remains active until indexing completes.
                        </span>
                      </div>
                    )}

                    {doc.lastReplacementAttempt?.status === 'failed' && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-900">
                        <strong>
                          Version {doc.lastReplacementAttempt.version} replacement failed:
                        </strong>{' '}
                        {doc.lastReplacementAttempt.errorMessage || 'Processing error.'} Your
                        previous working version (v{doc.version}) was preserved safely.
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Delete Document?</h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-slate-900">{deleteTarget.originalName}</span>?
              This permanently removes the PDF, all extracted chunks, and vector embeddings.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PDF Preview Modal */}
      <PdfPreviewModal
        documentId={previewTarget?.id || null}
        documentName={previewTarget?.name || ''}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
}

