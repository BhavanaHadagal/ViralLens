'use client';

import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileCheck2,
  FileSearch,
  Lock,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Zap,
} from 'lucide-react';
import { Logo } from '@/components/Logo';
import { HeroProductPreview } from '@/components/landing/HeroProductPreview';
import { LandingNavbar } from '@/components/landing/LandingNavbar';
import { ProductShowcaseMockup } from '@/components/landing/ProductShowcaseMockup';
import { Reveal } from '@/components/landing/Reveal';
import { useAuth } from '@/hooks/useAuth';

export default function LandingPage() {
  const { user } = useAuth();

  const features = [
    {
      icon: FileSearch,
      title: 'Smart Document Search',
      description:
        'Find relevant information across your uploaded documents using natural language.',
    },
    {
      icon: BookOpen,
      title: 'Answers You Can Verify',
      description:
        'Every answer can include document references and page numbers so you can verify the source.',
    },
    {
      icon: Lock,
      title: 'Your Documents, Your Space',
      description: 'Keep documents isolated within your private account.',
    },
    {
      icon: RefreshCw,
      title: 'Always Stay Updated',
      description:
        'Manage newer document versions and keep outdated content out of current search results.',
    },
  ];

  const steps = [
    {
      step: '01',
      icon: Upload,
      title: 'Upload your documents',
      description: 'Add your PDFs, reports, policies, or handbooks to your private workspace.',
    },
    {
      step: '02',
      icon: Sparkles,
      title: 'Let AI understand them',
      description:
        'ViralLens processes your documents so relevant information can be retrieved when you ask a question.',
    },
    {
      step: '03',
      icon: MessageSquare,
      title: 'Ask and get answers',
      description:
        'Ask questions naturally and explore answers with supporting page references.',
    },
  ];

  const privacyItems = [
    {
      icon: UserCheck,
      title: 'Private user document access',
      description: 'Every document and conversation is scoped strictly to your account.',
    },
    {
      icon: ShieldCheck,
      title: 'Protected authentication',
      description: 'Secure sign-in and session protection guard your personal workspace.',
    },
    {
      icon: FileCheck2,
      title: 'Secure document management',
      description: 'Validated PDF uploads and version updates keep your library reliable.',
    },
    {
      icon: Trash2,
      title: 'Controlled document deletion',
      description: 'Delete any document anytime to remove it from your library and search.',
    },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-[#09090b] dark:text-zinc-100">
      <LandingNavbar />

      {/* 3. Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-50/90 via-white to-white pt-16 pb-24 sm:pt-24 sm:pb-28 dark:from-[#0c0c12] dark:via-[#09090b] dark:to-[#09090b]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 text-center">
          <div className="animate-fade-in-up">
            <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-violet-200/90 bg-violet-50/80 px-3.5 py-1 text-[11px] font-semibold tracking-wider text-violet-700 uppercase dark:border-violet-500/30 dark:bg-violet-950/50 dark:text-violet-300">
              <Sparkles className="h-3.5 w-3.5" />
              YOUR DOCUMENTS, POWERED BY AI
            </div>

            <h1 className="mx-auto max-w-4xl text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08]">
              Stop Searching Documents.
              <br />
              Start{' '}
              <span className="bg-gradient-to-r from-violet-600 via-indigo-600 to-violet-600 bg-clip-text text-transparent dark:from-violet-400 dark:via-indigo-400 dark:to-violet-400">
                Getting Answers.
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base sm:text-lg text-slate-600 dark:text-zinc-400 leading-relaxed">
              Upload your PDFs, reports, contracts, and handbooks. Ask questions in plain English
              and get accurate answers backed by page-level citations.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <Link
                href={user ? '/dashboard' : '/register'}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-indigo-600/25 hover:bg-indigo-700 transition-all active:scale-[0.98]"
              >
                {user ? 'Go to Dashboard' : 'Start for Free'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#how-it-works"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-all dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                See How It Works
              </a>
            </div>

            <p className="mt-4 text-xs text-slate-500 dark:text-zinc-400">
              Upload your first document in seconds. No complicated setup.
            </p>

            {/* Three small trust indicators */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <Search className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                AI-powered document search
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                Answers with page citations
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                Private document workspace
              </span>
            </div>
          </div>

          {/* 4. Hero Visual */}
          <HeroProductPreview />
        </div>
      </section>

      {/* 5. Trust / Value Strip */}
      <section
        id="why-virallens"
        className="border-y border-slate-200/80 bg-slate-50/70 py-10 dark:border-zinc-800/80 dark:bg-[#0c0c10]"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Built for the way you work with documents
          </p>

          <div className="grid sm:grid-cols-3 gap-5 sm:gap-8 lg:divide-x lg:divide-slate-200 dark:lg:divide-zinc-800">
            {[
              { icon: Zap, label: 'Find information faster.' },
              { icon: CheckCircle2, label: 'Verify every answer.' },
              { icon: Lock, label: 'Keep your documents private.' },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className={`flex items-center gap-2.5 text-sm text-slate-600 dark:text-zinc-300 ${
                    idx > 0 ? 'lg:pl-8' : ''
                  }`}
                >
                  <Icon className="h-4 w-4 text-violet-600 dark:text-violet-400 shrink-0" />
                  <span className="font-medium">{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Features Section */}
      <section id="features" className="mx-auto max-w-6xl px-4 sm:px-6 py-20 sm:py-24">
        <Reveal className="max-w-2xl mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Everything you need to understand your documents.
          </h2>
          <p className="mt-4 text-base text-slate-600 dark:text-zinc-400 leading-relaxed">
            From uploading your first PDF to finding important information across multiple files,
            ViralLens makes documents easier to work with.
          </p>
        </Reveal>

        <div className="grid gap-6 sm:grid-cols-2">
          {features.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <Reveal key={feat.title} delayMs={idx * 70}>
                <div className="h-full rounded-2xl border border-slate-200/90 bg-white p-7 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-violet-200 dark:border-zinc-800 dark:bg-[#111115] dark:hover:border-violet-500/40">
                  <div className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-zinc-100">
                    {feat.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
                    {feat.description}
                  </p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* 7. How It Works Section */}
      <section
        id="how-it-works"
        className="border-y border-slate-200/80 bg-slate-50/60 py-20 sm:py-24 dark:border-zinc-800/80 dark:bg-[#0c0c10]"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal className="mx-auto max-w-2xl text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              From PDF to answers in three simple steps.
            </h2>
          </Reveal>

          <div className="relative grid gap-8 md:grid-cols-3">
            {/* Connecting line on desktop */}
            <div
              aria-hidden="true"
              className="hidden md:block absolute top-11 left-[16%] right-[16%] h-px bg-gradient-to-r from-violet-200 via-indigo-300 to-violet-200 dark:from-violet-900 dark:via-indigo-700 dark:to-violet-900"
            />

            {steps.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.step} delayMs={idx * 90}>
                  <div className="relative rounded-2xl border border-slate-200/90 bg-white p-7 text-center shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-zinc-800 dark:bg-[#111115]">
                    <div className="mx-auto mb-5 relative flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/25">
                      <Icon className="h-5 w-5" />
                      <span className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-[10px] font-bold text-white ring-2 ring-white dark:bg-violet-500 dark:ring-[#111115]">
                        {item.step}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. Product Preview Section */}
      <ProductShowcaseMockup />

      {/* 9. Privacy Section */}
      <section
        id="privacy"
        className="relative overflow-hidden bg-slate-950 py-20 sm:py-24 text-white"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 h-64 w-[36rem] rounded-full bg-violet-600/20 blur-3xl"
        />

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal className="max-w-2xl mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Your documents stay yours.
            </h2>
            <p className="mt-4 text-base text-slate-300 leading-relaxed">
              Your personal document workspace is designed with privacy and user-level access
              controls at its core.
            </p>
          </Reveal>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {privacyItems.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} delayMs={idx * 70}>
                  <div className="h-full rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
                    <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                    <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* 10. Final CTA Section */}
      <section className="relative overflow-hidden border-t border-slate-200/80 bg-gradient-to-br from-violet-50 via-white to-indigo-50 py-20 sm:py-24 dark:border-zinc-800 dark:from-violet-950/30 dark:via-[#09090b] dark:to-indigo-950/30">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 text-center">
          <Reveal>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white">
              Your next answer is already in your documents.
            </h2>
            <p className="mt-4 text-base text-slate-600 dark:text-zinc-400 leading-relaxed">
              Upload a document, ask a question, and discover a smarter way to work with
              information.
            </p>
            <div className="mt-8 flex flex-col items-center gap-4">
              <Link
                href={user ? '/dashboard' : '/register'}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-7 py-3.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/25 hover:bg-indigo-700 transition-all active:scale-[0.98]"
              >
                {user ? 'Open Dashboard' : 'Get Started for Free'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Already have an account?{' '}
                <Link
                  href="/login"
                  className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                >
                  Sign in
                </Link>
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 11. Footer */}
      <footer className="border-t border-slate-200/80 bg-white py-12 dark:border-zinc-800 dark:bg-[#09090b]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="space-y-2 max-w-xs">
            <Logo href="/" size="sm" />
            <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
              Chat with your PDFs and get accurate answers backed by page-level citations.
            </p>
          </div>

          <nav
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600 dark:text-zinc-400"
            aria-label="Footer navigation"
          >
            <a href="#features" className="hover:text-slate-950 dark:hover:text-white">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-slate-950 dark:hover:text-white">
              How It Works
            </a>
            <a href="#privacy" className="hover:text-slate-950 dark:hover:text-white">
              Privacy
            </a>
            <Link href="/login" className="hover:text-slate-950 dark:hover:text-white">
              Sign In
            </Link>
            <Link href="/register" className="hover:text-slate-950 dark:hover:text-white">
              Get Started
            </Link>
          </nav>

          <p className="text-xs text-slate-400 dark:text-zinc-500">
            &copy; {new Date().getFullYear()} ViralLens. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
