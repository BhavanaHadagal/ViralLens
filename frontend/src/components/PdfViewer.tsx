'use client';

import { Download, ExternalLink } from 'lucide-react';

interface PdfViewerProps {
  src: string;
  title: string;
  fileName: string;
}

export function PdfViewer({ src, title, fileName }: PdfViewerProps) {
  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex items-center justify-center gap-2 border-b border-slate-200 bg-white px-3 py-2 md:hidden dark:border-zinc-800 dark:bg-[#111115]">
        <a
          href={src}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Open PDF
        </a>
        <a
          href={src}
          download={fileName}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-zinc-700 dark:text-zinc-200"
        >
          <Download className="h-3.5 w-3.5" />
          Download
        </a>
      </div>
      <object data={src} type="application/pdf" className="min-h-0 flex-1 w-full" aria-label={title}>
        <iframe src={src} title={title} className="h-full w-full border-0" />
      </object>
    </div>
  );
}
