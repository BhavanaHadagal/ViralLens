'use client';

import { BookOpen } from 'lucide-react';
import type { Citation } from '@/types';

interface CitationChipProps {
  citation: Citation;
  active: boolean;
  onClick: () => void;
}

export function CitationChip({ citation, active, onClick }: CitationChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
        active
          ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200'
          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-indigo-500/50'
      }`}
    >
      <BookOpen className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
      <span className="truncate max-w-[180px]">{citation.documentName}</span>
      <span className="text-slate-400 dark:text-zinc-500">–</span>
      <span className="font-semibold">Page {citation.pageNumber}</span>
    </button>
  );
}

