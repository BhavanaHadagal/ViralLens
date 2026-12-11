'use client';

import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileUp, Loader2, Upload } from 'lucide-react';
import { documentService, extractErrorMessage } from '@/services/api';
import type { DocumentItem } from '@/types';

interface PdfUploadZoneProps {
  onUploaded: (doc: DocumentItem) => void;
  maxSizeMb?: number;
  compact?: boolean;
}

export function PdfUploadZone({
  onUploaded,
  maxSizeMb = 20,
  compact = false,
}: PdfUploadZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const validateAndUpload = async (file: File) => {
    setError(null);
    setSuccessMsg(null);

    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setError('Please choose a PDF file (.pdf).');
      return;
    }

    if (file.size === 0) {
      setError('This PDF file appears to be empty.');
      return;
    }

    const maxBytes = maxSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      setError(`This file exceeds the ${maxSizeMb} MB upload limit.`);
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      const doc = await documentService.upload(file, (pct) => setProgress(pct));
      setSuccessMsg(`"${doc.originalName}" uploaded and preparing for questions.`);
      onUploaded(doc);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not upload this file. Please try again.'));
    } finally {
      setUploading(false);
      setProgress(0);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (uploading) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void validateAndUpload(file);
    }
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!uploading) setDragActive(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setDragActive(false);
        }}
        onDrop={handleDrop}
        onClick={() => !uploading && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`relative rounded-2xl border-2 border-dashed text-center transition-all cursor-pointer ${
          compact ? 'px-5 py-6' : 'px-6 py-8'
        } ${
          dragActive
            ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/30'
            : 'border-slate-300 bg-slate-50/50 hover:border-indigo-400 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900/40 dark:hover:border-indigo-500/60 dark:hover:bg-zinc-900/70'
        } ${uploading ? 'pointer-events-none opacity-85' : ''}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void validateAndUpload(file);
          }}
        />

        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
          {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
        </div>

        <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
          {uploading
            ? `Uploading your PDF (${progress}%)...`
            : 'Drag and drop a PDF here, or click to browse'}
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
          PDF files up to {maxSizeMb} MB
        </p>

        {!uploading && (
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white shadow-xs hover:bg-indigo-700 transition-colors">
            <FileUp className="h-3.5 w-3.5" />
            Choose PDF File
          </span>
        )}

        {uploading && (
          <div className="mx-auto mt-4 max-w-xs">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-zinc-800">
              <div
                className="h-full bg-indigo-600 transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}
    </div>
  );
}
