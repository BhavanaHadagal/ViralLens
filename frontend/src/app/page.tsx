'use client';

import Link from 'next/link';
import {
  ArrowRight,
  BookCheck,
  FileSearch,
  GitBranch,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/hooks/useAuth';

export default function LandingPage() {
  const { user, loading } = useAuth();

  const features = [
    {
      icon: FileSearch,
      title: 'Page-Level Citations',
      description:
        'Every factual claim links directly to its exact source document, version, excerpt, and PDF page number.',
    },
    {
      icon: Lock,
      title: 'Strict User Isolation',
      description:
        'Vector retrieval pre-filters by authenticated user ID so your private PDFs never leak across accounts.',
    },
    {
      icon: GitBranch,
      title: 'Atomic Version Control',
      description:
        'Upload newer versions without exposing partial chunks or stale answers from superseded documents.',
    },
    {
      icon: Layers,
      title: 'Table-Aware Extraction',
      description:
        'Extracts text page-by-page while reconstructing multi-column tables and overlapping semantic chunks.',
    },
    {
      icon: ShieldCheck,
      title: 'Prompt-Injection Shield',
      description:
        'Treats all uploaded document text as untrusted data and refuses to answer without grounded context.',
    },
    {
      icon: BookCheck,
      title: 'Full Deletion Guarantee',
      description:
        'Deleting a document atomically purges its PDF file, database record, text chunks, and vector embeddings.',
    },
  ];

  const steps = [
    {
      step: '01',
      icon: Upload,
      title: 'Upload Your PDFs',
      description:
        'Drag and drop PDFs into your private workspace. ViralLens validates file signatures and tracks processing status in real time.',
    },
    {
      step: '02',
      icon: Sparkles,
      title: 'Semantic Vector Indexing',
      description:
        'Pages are parsed with page numbers and tables intact, split into overlapping chunks, and indexed in MongoDB Atlas Vector Search.',
    },
    {
      step: '03',
      icon: FileSearch,
      title: 'Ask & Verify Citations',
      description:
        'Chat naturally across all documents or filter to specific files, then click any citation to inspect the exact excerpt and PDF page.',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-3.5">
          <Logo href="/" />
          <div className="flex items-center gap-3">
            {!loading && user ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 transition-colors"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 transition-colors"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-20 sm:py-28 text-center">
          <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700">
            <Sparkles className="h-3.5 w-3.5" />
            Grounded Retrieval-Augmented Generation for Private PDFs
          </div>

          <h1 className="mx-auto max-w-3xl text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-slate-900">
            Chat With Your Documents
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base sm:text-lg text-slate-600 leading-relaxed">
            Upload reports, contracts, and research papers into ViralLens. Get accurate AI answers
            grounded strictly in your documents—complete with page-level citations, version
            control, and instant PDF preview.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link
              href={user ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700 transition-colors"
            >
              {user ? 'Go to Dashboard' : 'Get Started Free'}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Login to Workspace
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-20">
        <div className="text-center mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Built for Accuracy, Privacy, and Verifiability
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-600">
            Every layer of the RAG pipeline is engineered so you can trust every answer.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs hover:border-indigo-200 transition-colors"
              >
                <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-slate-900">{feat.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{feat.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section className="border-t border-slate-200 bg-white py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              How ViralLens Works
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              From raw PDF upload to cited answers in three transparent stages.
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-3">
            {steps.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="relative rounded-2xl border border-slate-200 bg-slate-50/70 p-6"
                >
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-xs font-bold tracking-wider text-indigo-600 uppercase">
                      Step {item.step}
                    </span>
                    <Icon className="h-5 w-5 text-slate-400" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 py-8">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 text-xs text-slate-500">
          <span>ViralLens – Chat With Your Documents</span>
          <span>Powered by Next.js, Express, MongoDB Atlas Vector Search &amp; Gemini</span>
        </div>
      </footer>
    </div>
  );
}

