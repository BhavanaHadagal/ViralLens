'use client';

import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileUp, Loader2, UploadCloud } from 'lucide-react';
import { documentService, extractErrorMessage } from '@/services/api';
import type { DocumentItem } from '@/types';

interface PdfUploadZoneProps {
  onUploaded: (doc: DocumentItem) => void;
  maxSizeMb?: number;
}

export function PdfUploadZone({ onUploaded, maxSizeMb = 20 }: PdfUploadZoneProps) {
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
      setError('Only PDF files (.pdf) are supported.');
      return;
    }

    if (file.size === 0) {
      setError('Selected PDF file is empty (0 bytes).');
      return;
    }

    const maxBytes = maxSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      setError(`File size exceeds the ${maxSizeMb} MB upload limit.`);
      return;
    }

    setUploading(true);
    setProgress(0);

    try {
      const doc = await documentService.upload(file, (pct) => setProgress(pct));
      setSuccessMsg(`Uploaded "${doc.originalName}". Processing text and vector embeddings...`);
      onUploaded(doc);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to upload PDF document.'));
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
        className={`relative rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-all cursor-pointer ${
          dragActive
            ? 'border-indigo-500 bg-indigo-50/70'
            : 'border-slate-300 bg-white hover:border-indigo-400 hover:bg-slate-50/60'
        } ${uploading ? 'pointer-events-none opacity-80' : ''}`}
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

        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          {uploading ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : (
            <UploadCloud className="h-6 w-6" />
          )}
        </div>

        <p className="text-sm font-semibold text-slate-900">
          {uploading ? `Uploading PDF (${progress}%)...` : 'Drop your PDF here, or click to browse'}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          PDF files only · Max {maxSizeMb} MB · Page numbers & tables preserved automatically
        </p>

        {!uploading && (
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white shadow-xs">
            <FileUp className="h-3.5 w-3.5" />
            Choose PDF File
          </span>
        )}

        {uploading && (
          <div className="mx-auto mt-4 max-w-xs">
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full bg-indigo-600 transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}
    </div>
  );
}

