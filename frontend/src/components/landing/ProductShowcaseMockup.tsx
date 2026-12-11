'use client';

import React from 'react';
import { BookOpen, FileText, FolderOpen, Sparkles } from 'lucide-react';
import { Reveal } from './Reveal';

export function ProductShowcaseMockup() {
  return (
    <section className="mx-auto max-w-6xl px-4 sm:px-6 py-20 sm:py-24">
      <Reveal className="mx-auto max-w-2xl text-center mb-12">
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
          Your documents have a lot to say.
        </h2>
        <p className="mt-4 text-base text-slate-600 dark:text-zinc-400 leading-relaxed">
          Find answers across your document library without manually searching through every page.
        </p>
      </Reveal>

      <Reveal delayMs={100}>
        <div className="rounded-3xl border border-slate-200/90 bg-slate-50/80 p-2.5 sm:p-4 shadow-xl shadow-slate-900/5 dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden grid lg:grid-cols-12 dark:border-zinc-800 dark:bg-[#111115]">
            {/* Document Sidebar */}
            <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-200/80 bg-slate-50/60 p-4 space-y-2.5 dark:border-zinc-800 dark:bg-zinc-900/40">
              <div className="flex items-center gap-2 px-1 pb-1 text-xs font-semibold text-slate-500 dark:text-zinc-400">
                <FolderOpen className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                Document Library
              </div>
              {[
                { name: 'Annual_Report.pdf', ver: 'v2', active: true },
                { name: 'Employee_Handbook.pdf', ver: 'v1', active: false },
                { name: 'Vendor_Contract.pdf', ver: 'v3', active: false },
                { name: 'Security_Overview.pdf', ver: 'v1', active: false },
              ].map((item) => (
                <div
                  key={item.name}
                  className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs ${
                    item.active
                      ? 'bg-violet-50 text-violet-900 font-semibold border border-violet-200/80 dark:bg-violet-950/60 dark:text-violet-200 dark:border-violet-500/30'
                      : 'text-slate-600 dark:text-zinc-400'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.name}</span>
                  </div>
                  <span className="text-[10px] opacity-70">{item.ver}</span>
                </div>
              ))}
            </div>

            {/* Chat Interface */}
            <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200/80 p-5 space-y-4 dark:border-zinc-800">
              <div className="flex justify-end">
                <div className="rounded-2xl bg-slate-900 px-4 py-2.5 text-xs text-white max-w-[88%] dark:bg-indigo-600">
                  What were the Q4 operating highlights and renewal deadlines?
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-slate-50/50 p-4 space-y-3 dark:border-zinc-800 dark:bg-zinc-900/40">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-violet-700 dark:text-violet-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  Grounded Answer
                </div>
                <p className="text-xs text-slate-700 dark:text-zinc-300 leading-relaxed">
                  Operating revenue grew <strong>18% year-over-year</strong> in Q4. Enterprise
                  vendor renewals require written notice at least <strong>30 days</strong> before
                  October 31.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-white px-2.5 py-1 text-[11px] font-medium text-violet-800 dark:border-violet-500/30 dark:bg-zinc-900 dark:text-violet-300">
                    <BookOpen className="h-3 w-3" />
                    Annual_Report.pdf – Page 8
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                    <BookOpen className="h-3 w-3" />
                    Vendor_Contract.pdf – Page 4
                  </span>
                </div>
              </div>
            </div>

            {/* Source Citation Panel */}
            <div className="lg:col-span-4 bg-slate-50/40 p-5 space-y-3 dark:bg-zinc-900/20">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Source Citation
                </span>
                <span className="rounded-md bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-800 dark:bg-violet-950/70 dark:text-violet-300">
                  Page 8
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                  Annual_Report.pdf
                </p>
                <p className="text-[11px] text-slate-600 dark:text-zinc-400 leading-relaxed">
                  &ldquo;Fourth-quarter operating revenue increased 18% compared to the prior year,
                  driven by expansion across enterprise accounts and improved retention.&rdquo;
                </p>
              </div>

              <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-3 text-center text-[11px] text-slate-500 dark:border-zinc-700 dark:bg-zinc-900/40 dark:text-zinc-400">
                Click any citation in ViralLens to jump straight to the matching PDF page.
              </div>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

