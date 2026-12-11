'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Plus } from 'lucide-react';
import { AppSidebar } from '@/components/AppSidebar';
import { DocumentTable } from '@/components/DocumentTable';
import { PdfUploadZone } from '@/components/PdfUploadZone';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuth } from '@/hooks/useAuth';
import { documentService, extractErrorMessage } from '@/services/api';
import type { DocumentItem } from '@/types';

export default function DocumentsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showDropzone, setShowDropzone] = useState(true);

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
        setLoadError(extractErrorMessage(err, 'Could not load documents.'));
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
    showToast(`"${doc.originalName}" uploaded and processing.`, 'success');
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#09090b]">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-[#09090b]">
      <AppSidebar />

      <main className="flex-1 min-w-0 px-4 py-6 sm:px-8 sm:py-8 max-w-6xl mx-auto w-full space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              My Documents
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
              Upload, search, update versions, or remove PDFs from your library.
            </p>
          </div>

          <Button
            variant={showDropzone ? 'outline' : 'primary'}
            onClick={() => setShowDropzone((prev) => !prev)}
          >
            <Plus className="h-4 w-4" />
            {showDropzone ? 'Hide Upload Area' : 'Upload Document'}
          </Button>
        </div>

        {showDropzone && (
          <Card className="p-5">
            <PdfUploadZone onUploaded={handleUploaded} />
          </Card>
        )}

        <DocumentTable
          documents={documents}
          loading={loadingDocs}
          error={loadError}
          pageSize={10}
          onRefresh={() => void fetchDocuments()}
          onDocumentRemoved={(id) =>
            setDocuments((prev) => prev.filter((doc) => doc.id !== id))
          }
          emptyAction={
            !showDropzone ? (
              <Button onClick={() => setShowDropzone(true)}>
                <Plus className="h-4 w-4" />
                Upload PDF
              </Button>
            ) : undefined
          }
        />
      </main>
    </div>
  );
}

