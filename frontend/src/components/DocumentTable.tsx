'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Loader2,
  MessageSquareText,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { documentService, extractErrorMessage } from '@/services/api';
import type { DocumentItem } from '@/types';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { EmptyState } from './ui/EmptyState';
import { Modal } from './ui/Modal';
import { Skeleton } from './ui/Skeleton';
import { useToast } from './ui/ToastProvider';
import { PdfPreviewModal } from './PdfPreviewModal';

type FilterStatus = 'all' | 'ready' | 'processing' | 'failed';
type SortOption = 'newest' | 'name' | 'size';

interface DocumentTableProps {
  documents: DocumentItem[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onDocumentRemoved: (id: string) => void;
  pageSize?: number;
  emptyAction?: React.ReactNode;
}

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

function getFriendlyStage(stage?: string): string {
  switch (stage) {
    case 'extracting':
      return 'Reading pages...';
    case 'ocr':
      return 'Reading scanned pages...';
    case 'chunking':
      return 'Organizing text...';
    case 'embedding':
      return 'Almost ready...';
    default:
      return 'Preparing...';
  }
}

export function DocumentTable({
  documents,
  loading,
  error,
  onRefresh,
  onDocumentRemoved,
  pageSize = 8,
  emptyAction,
}: DocumentTableProps) {
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [page, setPage] = useState(1);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);
  const [previewTarget, setPreviewTarget] = useState<{ id: string; name: string } | null>(null);

  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceDocIdRef = useRef<string | null>(null);

  const filteredAndSorted = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = documents.filter((doc) => {
      if (query && !doc.originalName.toLowerCase().includes(query)) return false;
      if (filter === 'ready') return doc.status === 'ready';
      if (filter === 'processing') {
        return doc.status === 'processing' || doc.status === 'uploading';
      }
      if (filter === 'failed') return doc.status === 'failed';
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'name') return a.originalName.localeCompare(b.originalName);
      if (sortBy === 'size') return b.fileSize - a.fileSize;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [documents, search, filter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filteredAndSorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const triggerReplace = (docId: string) => {
    replaceDocIdRef.current = docId;
    replaceInputRef.current?.click();
  };

  const handleReplaceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = replaceDocIdRef.current;
    e.target.value = '';
    replaceDocIdRef.current = null;
    if (!file || !targetId) return;

    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      showToast('Please select a valid PDF file (.pdf).', 'error');
      return;
    }

    setBusyId(targetId);
    try {
      await documentService.replace(targetId, file);
      showToast(
        'Updating your document. Your previous copy stays ready until the new version finishes.',
        'info',
      );
      onRefresh();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not update this document.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRetry = async (doc: DocumentItem) => {
    setBusyId(doc.id);
    try {
      await documentService.retry(doc.id);
      showToast(`Retrying "${doc.originalName}"...`, 'info');
      onRefresh();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Retry failed.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setBusyId(target.id);

    try {
      await documentService.remove(target.id);
      onDocumentRemoved(target.id);
      showToast(`"${target.originalName}" was deleted.`, 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not delete document.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <input
        ref={replaceInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={handleReplaceFile}
      />

      <Card className="overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 w-fit dark:bg-zinc-900">
            {(
              [
                ['all', 'All'],
                ['ready', 'Ready'],
                ['processing', 'Processing'],
                ['failed', 'Failed'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setFilter(key);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  filter === key
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search documents..."
                aria-label="Search documents"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:bg-zinc-900 dark:focus:border-indigo-400"
              />
            </div>

            <div className="relative inline-flex items-center">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400 pointer-events-none ml-2.5 absolute" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort documents"
                className="rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                <option value="newest">Newest first</option>
                <option value="name">Name (A–Z)</option>
                <option value="size">Size (largest)</option>
              </select>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={onRefresh}
              aria-label="Refresh documents"
              title="Refresh list"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Body */}
        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="flex items-center justify-between gap-4 py-2">
                <div className="flex items-center gap-3 flex-1">
                  <Skeleton className="h-9 w-9 rounded-xl" />
                  <div className="space-y-2 flex-1 max-w-xs">
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
                <Skeleton className="h-7 w-24 rounded-full" />
              </div>
            ))}
          </div>
        ) : error ? (
          <EmptyState
            icon={<AlertTriangle className="h-6 w-6 text-rose-500" />}
            title="Could not load documents"
            description={error}
            action={
              <Button variant="outline" size="sm" onClick={onRefresh}>
                Try Again
              </Button>
            }
          />
        ) : documents.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-6 w-6" />}
            title="No documents yet"
            description="Upload your first PDF document to start asking questions and getting cited answers."
            action={emptyAction}
          />
        ) : paginated.length === 0 ? (
          <EmptyState
            icon={<Search className="h-6 w-6" />}
            title="No matching documents"
            description="Try adjusting your search query or status filter."
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:border-zinc-800 dark:text-zinc-500">
                    <th className="py-3 pl-5 pr-3">Document</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Uploaded</th>
                    <th className="py-3 px-3">Size</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-zinc-800/80">
                  {paginated.map((doc) => {
                    const isBusy = busyId === doc.id;
                    const isProcessing =
                      doc.status === 'processing' || doc.status === 'uploading';

                    return (
                      <React.Fragment key={doc.id}>
                        <tr className="hover:bg-slate-50/70 dark:hover:bg-zinc-900/40 transition-colors">
                          <td className="py-3.5 pl-5 pr-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                                <FileText className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-medium text-slate-900 dark:text-zinc-100 truncate max-w-[260px]">
                                    {doc.originalName}
                                  </span>
                                  <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-zinc-800 dark:text-zinc-400">
                                    v{doc.version}
                                  </span>
                                </div>
                                {doc.status === 'ready' && doc.pageCount > 0 && (
                                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                                    {doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-3 text-xs font-medium text-slate-500 dark:text-zinc-400">
                            PDF
                          </td>
                          <td className="py-3.5 px-3 text-xs text-slate-600 dark:text-zinc-400 whitespace-nowrap">
                            {formatDate(doc.createdAt)}
                          </td>
                          <td className="py-3.5 px-3 text-xs text-slate-600 dark:text-zinc-400 whitespace-nowrap">
                            {formatBytes(doc.fileSize)}
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            {isProcessing && (
                              <Badge variant="processing">
                                <Loader2 className="h-3 w-3 animate-spin" />
                                {getFriendlyStage(doc.processingStage)}
                              </Badge>
                            )}
                            {doc.status === 'ready' && (
                              <Badge variant="success">
                                <CheckCircle2 className="h-3 w-3" />
                                Ready
                              </Badge>
                            )}
                            {doc.status === 'failed' && (
                              <Badge variant="error">
                                <AlertTriangle className="h-3 w-3" />
                                Failed
                              </Badge>
                            )}
                          </td>
                          <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {doc.status === 'ready' && (
                                <Link
                                  href={`/chat?doc=${doc.id}`}
                                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-950 transition-colors"
                                >
                                  <MessageSquareText className="h-3.5 w-3.5" />
                                  Chat
                                </Link>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setPreviewTarget({ id: doc.id, name: doc.originalName })
                                }
                                title="Open document"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Open
                              </Button>
                              {!isProcessing && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() => triggerReplace(doc.id)}
                                  title="Replace with newer version"
                                >
                                  <Upload className="h-3.5 w-3.5" />
                                  Replace
                                </Button>
                              )}
                              {doc.status === 'failed' && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={isBusy}
                                  onClick={() => void handleRetry(doc)}
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  Retry
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => setDeleteTarget(doc)}
                                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                                aria-label={`Delete ${doc.originalName}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>

                        {(doc.status === 'failed' && doc.errorMessage) ||
                        doc.lastReplacementAttempt ? (
                          <tr>
                            <td colSpan={6} className="px-5 pb-3 pt-0">
                              {doc.status === 'failed' && doc.errorMessage && (
                                <div className="rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-2 text-xs text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                                  {doc.errorMessage}
                                </div>
                              )}
                              {doc.lastReplacementAttempt?.status === 'processing' && (
                                <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-xs text-indigo-800 flex items-center gap-2 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-300">
                                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                                  <span>
                                    Updating to version {doc.lastReplacementAttempt.version}. Your
                                    current version stays available until processing finishes.
                                  </span>
                                </div>
                              )}
                              {doc.lastReplacementAttempt?.status === 'failed' && (
                                <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
                                  <strong>
                                    Version {doc.lastReplacementAttempt.version} update failed:
                                  </strong>{' '}
                                  {doc.lastReplacementAttempt.errorMessage || 'Processing error.'}{' '}
                                  Your previous version (v{doc.version}) was kept safely.
                                </div>
                              )}
                            </td>
                          </tr>
                        ) : null}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-200/80 dark:divide-zinc-800">
              {paginated.map((doc) => {
                const isBusy = busyId === doc.id;
                const isProcessing = doc.status === 'processing' || doc.status === 'uploading';
                return (
                  <div key={doc.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                          <FileText className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-zinc-100 truncate">
                            {doc.originalName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-zinc-400">
                            v{doc.version} · {formatBytes(doc.fileSize)} · {formatDate(doc.createdAt)}
                          </p>
                        </div>
                      </div>
                      {isProcessing && (
                        <Badge variant="processing">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          {getFriendlyStage(doc.processingStage)}
                        </Badge>
                      )}
                      {doc.status === 'ready' && <Badge variant="success">Ready</Badge>}
                      {doc.status === 'failed' && <Badge variant="error">Failed</Badge>}
                    </div>

                    {doc.status === 'failed' && doc.errorMessage && (
                      <p className="text-xs text-rose-700 dark:text-rose-400">
                        {doc.errorMessage}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {doc.status === 'ready' && (
                        <Link
                          href={`/chat?doc=${doc.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white"
                        >
                          <MessageSquareText className="h-3.5 w-3.5" />
                          Chat
                        </Link>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPreviewTarget({ id: doc.id, name: doc.originalName })}
                      >
                        Open
                      </Button>
                      {!isProcessing && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => triggerReplace(doc.id)}
                        >
                          Replace
                        </Button>
                      )}
                      {doc.status === 'failed' && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleRetry(doc)}
                        >
                          Retry
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => setDeleteTarget(doc)}
                        className="text-rose-600 dark:text-rose-400"
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-200/80 px-5 py-3 text-xs text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
                <span>
                  Page {safePage} of {totalPages} ({filteredAndSorted.length} files)
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next page"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete document?"
        maxWidthClass="max-w-md"
      >
        <p className="text-sm text-slate-600 dark:text-zinc-400">
          Are you sure you want to delete{' '}
          <span className="font-semibold text-slate-900 dark:text-zinc-100">
            {deleteTarget?.originalName}
          </span>
          ? This permanently removes the PDF and removes it from future answers.
        </p>
        <div className="mt-6 flex justify-end gap-2.5">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={() => void confirmDelete()}>
            Delete Permanently
          </Button>
        </div>
      </Modal>

      <PdfPreviewModal
        documentId={previewTarget?.id || null}
        documentName={previewTarget?.name || ''}
        onClose={() => setPreviewTarget(null)}
      />
    </>
  );
}

