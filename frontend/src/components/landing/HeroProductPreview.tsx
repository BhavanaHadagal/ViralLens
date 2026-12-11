'use client';

import React, { useState } from 'react';
import { BookOpen, CheckCircle2, FileText, Sparkles, UploadCloud } from 'lucide-react';

const DEMO_DOCS = [
  { name: 'Annual_Report.pdf', pages: '38 pages' },
  { name: 'Employee_Handbook.pdf', pages: '24 pages' },
  { name: 'Company_Policy.pdf', pages: '14 pages' },
];

export function HeroProductPreview() {
  const [selectedDoc, setSelectedDoc] = useState('Employee_Handbook.pdf');

  return (
    <div className="relative mx-auto mt-14 max-w-4xl">
      {/* Soft violet glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-10 -top-6 -bottom-6 rounded-full bg-gradient-to-r from-violet-200/40 via-indigo-200/35 to-sky-200/30 blur-3xl dark:from-violet-900/25 dark:via-indigo-900/20 dark:to-sky-900/15"
      />

      {/* Main floating workspace */}
      <div className="relative animate-float-gentle rounded-2xl border border-slate-200/90 bg-white/95 p-2 shadow-2xl shadow-slate-900/10 backdrop-blur-xs dark:border-zinc-800 dark:bg-[#111115]/95">
        <div className="rounded-xl border border-slate-200/80 bg-white overflow-hidden dark:border-zinc-800 dark:bg-[#0c0c10]">
          {/* Top chrome */}
          <div className="flex items-center justify-between border-b border-slate-200/80 bg-slate-50/80 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-zinc-700" />
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-zinc-700" />
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-zinc-700" />
            </div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
              Interactive Demo Preview
            </span>
            <span className="rounded-full bg-violet-50 border border-violet-200/80 px-2 py-0.5 text-[10px] font-medium text-violet-700 dark:bg-violet-950/60 dark:border-violet-500/30 dark:text-violet-300">
              Sample Workspace
            </span>
          </div>

          <div className="grid md:grid-cols-12">
            {/* Left Panel: Documents */}
            <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200/80 bg-slate-50/50 p-4 space-y-2 text-left dark:border-zinc-800 dark:bg-zinc-900/30">
              <p className="px-1.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                Documents
              </p>
              {DEMO_DOCS.map((doc) => {
                const active = selectedDoc === doc.name;
                return (
                  <button
                    key={doc.name}
                    type="button"
                    onClick={() => setSelectedDoc(doc.name)}
                    className={`w-full flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-violet-200 bg-violet-50/80 shadow-2xs dark:border-violet-500/40 dark:bg-violet-950/40'
                        : 'border-slate-200/70 bg-white hover:border-slate-300 dark:border-zinc-800 dark:bg-zinc-900/70'
                    }`}
                  >
                    <FileText
                      className={`h-4 w-4 shrink-0 ${
                        active
                          ? 'text-violet-600 dark:text-violet-400'
                          : 'text-slate-400 dark:text-zinc-500'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-800 dark:text-zinc-100 truncate">
                        {doc.name}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-zinc-400">{doc.pages}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Center Panel: Chat Conversation */}
            <div className="md:col-span-8 p-5 space-y-4 text-left">
              <div className="flex justify-end">
                <div className="rounded-2xl bg-slate-900 px-4 py-2.5 text-xs sm:text-sm text-white shadow-xs dark:bg-indigo-600">
                  What is the company&apos;s annual leave policy?
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4 space-y-3 dark:border-zinc-800 dark:bg-zinc-900/50">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-violet-700 dark:text-violet-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  ViralLens AI
                </div>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-zinc-300 leading-relaxed">
                  According to the employee handbook, employees are entitled to annual paid leave
                  as specified in the policy.
                </p>

                {/* Source Card */}
                <div className="pt-1">
                  <div className="inline-flex items-center gap-2 rounded-xl border border-violet-200/90 bg-white px-3 py-2 shadow-2xs dark:border-violet-500/30 dark:bg-zinc-900">
                    <BookOpen className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                    <span className="text-xs font-medium text-slate-800 dark:text-zinc-200">
                      Employee_Handbook.pdf
                    </span>
                    <span className="rounded-md bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:bg-violet-950/70 dark:text-violet-300">
                      Page 12
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Document Upload Card */}
      <div className="hidden sm:flex animate-float-card absolute -bottom-5 -right-3 lg:-right-6 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xl shadow-slate-900/10 dark:border-zinc-700 dark:bg-zinc-900">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
          <UploadCloud className="h-4.5 w-4.5" />
        </div>
        <div className="text-left">
          <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
            Company_Policy.pdf
          </p>
          <p className="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
            <CheckCircle2 className="h-3 w-3" />
            Ready for questions
          </p>
        </div>
      </div>
    </div>
  );
}

