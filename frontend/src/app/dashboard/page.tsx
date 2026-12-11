'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  FolderOpen,
  Loader2,
  MessageSquarePlus,
  Plus,
} from 'lucide-react';
import { AppSidebar } from '@/components/AppSidebar';
import { DocumentTable } from '@/components/DocumentTable';
import { PdfUploadZone } from '@/components/PdfUploadZone';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuth } from '@/hooks/useAuth';
import { documentService, extractErrorMessage } from '@/services/api';
import type { DocumentItem } from '@/types';

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);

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
        setLoadError(extractErrorMessage(err, 'Could not load your documents.'));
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

  // Poll automatically while any document or replacement is processing
  useEffect(() => {
    const hasProcessing = documents.some(
      (doc) =>
        doc.status === 'processing' ||
        doc.status === 'uploading' ||
        doc.lastReplacementAttempt?.status === 'processing',
    );
    if (!hasProcessing) return;

    const timer = setInterval(() => {
      void fetchDocuments(true);
    }, 1500);
    return () => clearInterval(timer);
  }, [documents, fetchDocuments]);

  const handleUploaded = (doc: DocumentItem) => {
    setDocuments((prev) => [doc, ...prev]);
    setUploadModalOpen(false);
    showToast(`"${doc.originalName}" uploaded and preparing for questions.`, 'success');
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#09090b]">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
      </div>
    );
  }

  const totalCount = documents.length;
  const readyCount = documents.filter((d) => d.status === 'ready').length;
  const processingCount = documents.filter(
    (d) => d.status === 'processing' || d.status === 'uploading',
  ).length;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-[#09090b]">
      <AppSidebar />

      <main className="flex-1 min-w-0 px-4 py-6 sm:px-8 sm:py-8 max-w-6xl mx-auto w-full space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Welcome back{user.name ? `, ${user.name.split(' ')[0]}` : ''}
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
              Manage your documents and explore insights with AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button onClick={() => setUploadModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Upload New Document
            </Button>
          </div>
        </div>

        {/* Compact Statistics */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Total Documents
              </p>
              <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">
                {totalCount}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center dark:bg-zinc-800 dark:text-zinc-300">
              <FileText className="h-5 w-5" />
            </div>
          </Card>

          <Card className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Ready Documents
              </p>
              <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">
                {readyCount}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center dark:bg-emerald-950/60 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </Card>

          <Card className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Processing Documents
              </p>
              <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">
                {processingCount}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center dark:bg-indigo-950/60 dark:text-indigo-400">
              <Clock className="h-5 w-5" />
            </div>
          </Card>
        </div>

        {/* Quick Actions */}
        <div className="grid gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => setUploadModalOpen(true)}
            className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white px-4 py-3.5 text-left hover:border-indigo-300 transition-colors dark:border-zinc-800 dark:bg-[#111115] dark:hover:border-indigo-500/40 cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center dark:bg-indigo-950/60 dark:text-indigo-400">
                <Plus className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  Upload New Document
                </p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">Add a PDF file</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </button>

          <Link
            href="/chat"
            className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white px-4 py-3.5 hover:border-indigo-300 transition-colors dark:border-zinc-800 dark:bg-[#111115] dark:hover:border-indigo-500/40"
          >
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center dark:bg-emerald-950/60 dark:text-emerald-400">
                <MessageSquarePlus className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  Start New Chat
                </p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">Ask your documents</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            href="/documents"
            className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white px-4 py-3.5 hover:border-indigo-300 transition-colors dark:border-zinc-800 dark:bg-[#111115] dark:hover:border-indigo-500/40"
          >
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center dark:bg-zinc-800 dark:text-zinc-300">
                <FolderOpen className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  View All Documents
                </p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Manage &amp; replace files
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>
        </div>

        {/* Recent Documents */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Recent Documents
            </h2>
            {documents.length > 0 && (
              <Link
                href="/documents"
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
              >
                Manage all
              </Link>
            )}
          </div>

          <DocumentTable
            documents={documents}
            loading={loadingDocs}
            error={loadError}
            pageSize={6}
            onRefresh={() => void fetchDocuments()}
            onDocumentRemoved={(id) =>
              setDocuments((prev) => prev.filter((doc) => doc.id !== id))
            }
            emptyAction={
              <Button onClick={() => setUploadModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Upload Your First PDF
              </Button>
            }
          />
        </div>
      </main>

      <Modal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        title="Upload New Document"
        description="Add a PDF file to your private workspace."
      >
        <PdfUploadZone onUploaded={handleUploaded} compact />
      </Modal>
    </div>
  );
}
